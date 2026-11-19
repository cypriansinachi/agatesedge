/**
 * Shipment fulfilment: ship -> deliver -> earnings release, cancellations and
 * the authorisation checks inside the order service.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ForbiddenError } from "@/lib/errors";
import { getVendorBalances } from "@/server/services/ledger.service";
import { cancelVendorOrder, markDelivered, markRefunded, shipVendorOrder } from "@/server/services/order.service";
import {
  adminActor,
  checkout,
  createAdmin,
  createCustomer,
  createProduct,
  createVendor,
  customerActor,
  getOrder,
  payOrder,
  resetDb,
  setSettings,
} from "./helpers";

const DAY = 24 * 60 * 60 * 1000;
const ship = { carrier: "GIG Logistics", trackingNumber: "GIG-2611-0042" };

beforeEach(async () => {
  await resetDb();
  await setSettings({ commissionBps: 1000, shippingFeeKobo: 250_000, freeShippingMinKobo: null, holdDays: 3 });
});

/** A paid order with one shipment from each of two vendors. */
async function paidTwoVendorOrder() {
  const admin = await createAdmin();
  const a = await createVendor({ storeName: "Computer Village Hub" });
  const b = await createVendor({ storeName: "Abuja Gadgets" });
  const laptop = await createProduct({ vendorId: a.vendor.id, priceKobo: 4_500_000, stockQty: 4 });
  const speaker = await createProduct({ vendorId: b.vendor.id, priceKobo: 1_200_000, stockQty: 6 });
  const customer = await createCustomer();
  const placed = await checkout(customer, [
    { productId: laptop.id, quantity: 1 },
    { productId: speaker.id, quantity: 2 },
  ]);
  await payOrder(placed.orderId);
  const order = await getOrder(placed.orderId);
  const voA = order.vendorOrders.find((v) => v.vendorId === a.vendor.id)!;
  const voB = order.vendorOrders.find((v) => v.vendorId === b.vendor.id)!;
  return { admin, a, b, laptop, speaker, customer, orderId: placed.orderId, voA, voB };
}

describe("shipping and delivery", () => {
  it("vendor ships, customer confirms delivery, earnings become available with a 0-day hold", async () => {
    await setSettings({ holdDays: 0 });
    const { a, customer, orderId, voA } = await paidTwoVendorOrder();

    await shipVendorOrder(a.actor, { vendorOrderId: voA.id, ...ship });
    let vo = await db.vendorOrder.findUniqueOrThrow({ where: { id: voA.id } });
    expect(vo).toMatchObject({ status: "SHIPPED", carrier: "GIG Logistics", trackingNumber: "GIG-2611-0042" });
    expect(vo.shippedAt).toBeInstanceOf(Date);
    expect(await db.notification.count({ where: { userId: customer.id, type: "order.shipped" } })).toBe(1);

    await markDelivered(customerActor(customer), voA.id);
    vo = await db.vendorOrder.findUniqueOrThrow({ where: { id: voA.id } });
    expect(vo.status).toBe("DELIVERED");
    expect(vo.deliveredAt).toBeInstanceOf(Date);

    // Hold starts at delivery; with 0 hold days the funds are released immediately.
    const entries = await db.ledgerEntry.findMany({ where: { vendorOrderId: voA.id } });
    for (const e of entries) expect(e.availableAt?.getTime()).toBe(vo.deliveredAt!.getTime());

    const balances = await getVendorBalances(a.vendor.id);
    // subtotal 4,500,000 + shipping 250,000 - 10% commission 450,000
    expect(balances.availableKobo).toBe(4_500_000 + 250_000 - 450_000);
    expect(balances.availableKobo).toBe(voA.vendorNetKobo);
    expect(balances.pendingKobo).toBe(0);

    // The other vendor's shipment is still processing -> the order is still in progress.
    expect((await getOrder(orderId)).status).toBe("PAID");
    const events = await db.orderEvent.findMany({ where: { vendorOrderId: voA.id }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.status)).toEqual(["AWAITING_PAYMENT", "PROCESSING", "SHIPPED", "DELIVERED"]);
    expect(events.at(-1)!.note).toBe("Delivery confirmed by customer");
  });

  it("with a 3-day hold, delivered earnings stay pending until the hold period ends", async () => {
    const { a, admin, voA } = await paidTwoVendorOrder();
    await shipVendorOrder(a.actor, { vendorOrderId: voA.id, ...ship });
    await markDelivered(adminActor(admin), voA.id);

    const vo = await db.vendorOrder.findUniqueOrThrow({ where: { id: voA.id } });
    const entries = await db.ledgerEntry.findMany({ where: { vendorOrderId: voA.id } });
    for (const e of entries) expect(e.availableAt!.getTime()).toBe(vo.deliveredAt!.getTime() + 3 * DAY);

    const now = await getVendorBalances(a.vendor.id);
    expect(now).toMatchObject({ availableKobo: 0, pendingKobo: voA.vendorNetKobo });

    const afterHold = await getVendorBalances(a.vendor.id, db, new Date(vo.deliveredAt!.getTime() + 3 * DAY + 1000));
    expect(afterHold).toMatchObject({ availableKobo: voA.vendorNetKobo, pendingKobo: 0 });
  });

  it("the order is COMPLETED once every shipment is delivered", async () => {
    const { a, b, customer, orderId, voA, voB } = await paidTwoVendorOrder();
    await shipVendorOrder(a.actor, { vendorOrderId: voA.id, ...ship });
    await shipVendorOrder(b.actor, { vendorOrderId: voB.id, carrier: "DHL", trackingNumber: "DHL-77" });
    await markDelivered(customerActor(customer), voA.id);
    expect((await getOrder(orderId)).status).toBe("PAID");
    await markDelivered(b.actor, voB.id);
    expect((await getOrder(orderId)).status).toBe("COMPLETED");
  });

  it("enforces the shipment state machine", async () => {
    const { a, customer, voA } = await paidTwoVendorOrder();

    // Cannot deliver before shipping.
    await expect(markDelivered(customerActor(customer), voA.id)).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
      status: 409,
    });

    await shipVendorOrder(a.actor, { vendorOrderId: voA.id, ...ship });
    // Cannot ship twice or cancel after shipping.
    await expect(shipVendorOrder(a.actor, { vendorOrderId: voA.id, ...ship })).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
    await expect(cancelVendorOrder(a.actor, { vendorOrderId: voA.id, reason: "Changed my mind" })).rejects.toMatchObject({
      code: "INVALID_TRANSITION",
    });
  });

  it("cannot ship a shipment that has not been paid for", async () => {
    const { vendor, actor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id });
    const customer = await createCustomer();
    const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);
    const vo = (await getOrder(placed.orderId)).vendorOrders[0];
    await expect(shipVendorOrder(actor, { vendorOrderId: vo.id, ...ship })).rejects.toThrow(
      "Cannot change shipment status from AWAITING_PAYMENT to SHIPPED",
    );
  });
});

describe("authorisation inside the order service", () => {
  it("vendor A cannot ship, deliver or cancel vendor B's shipment", async () => {
    const { a, voB } = await paidTwoVendorOrder();
    await expect(shipVendorOrder(a.actor, { vendorOrderId: voB.id, ...ship })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(markDelivered(a.actor, voB.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(cancelVendorOrder(a.actor, { vendorOrderId: voB.id, reason: "Not my order" })).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
    expect((await db.vendorOrder.findUniqueOrThrow({ where: { id: voB.id } })).status).toBe("PROCESSING");
  });

  it("a customer cannot confirm delivery of another customer's shipment", async () => {
    const { a, voA } = await paidTwoVendorOrder();
    await shipVendorOrder(a.actor, { vendorOrderId: voA.id, ...ship });
    const stranger = await createCustomer();
    await expect(markDelivered(customerActor(stranger), voA.id)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await db.vendorOrder.findUniqueOrThrow({ where: { id: voA.id } })).status).toBe("SHIPPED");
  });

  it("an admin can act on any shipment", async () => {
    const { admin, voB } = await paidTwoVendorOrder();
    await shipVendorOrder(adminActor(admin), { vendorOrderId: voB.id, ...ship });
    expect((await db.vendorOrder.findUniqueOrThrow({ where: { id: voB.id } })).status).toBe("SHIPPED");
  });

  it("returns NotFound for an unknown shipment", async () => {
    const { a } = await paidTwoVendorOrder();
    await expect(shipVendorOrder(a.actor, { vendorOrderId: "does-not-exist", ...ship })).rejects.toThrow("Order not found");
  });
});

describe("cancellation after payment", () => {
  it("restores stock, reverses the vendor's earnings, flags a refund and recalculates the order", async () => {
    const { admin, b, speaker, customer, orderId, voB } = await paidTwoVendorOrder();
    expect((await db.product.findUniqueOrThrow({ where: { id: speaker.id } })).stockQty).toBe(4);
    expect((await getVendorBalances(b.vendor.id)).pendingKobo).toBe(voB.vendorNetKobo);

    await cancelVendorOrder(b.actor, { vendorOrderId: voB.id, reason: "Item damaged in our warehouse" });

    const vo = await db.vendorOrder.findUniqueOrThrow({ where: { id: voB.id } });
    expect(vo).toMatchObject({ status: "CANCELLED", refundRequired: true, cancelReason: "Item damaged in our warehouse" });
    expect(await db.product.findUniqueOrThrow({ where: { id: speaker.id } })).toMatchObject({ stockQty: 6, soldCount: 0 });

    const entries = await db.ledgerEntry.findMany({ where: { vendorOrderId: voB.id } });
    expect(entries.map((e) => e.type).sort()).toEqual(["COMMISSION", "REVERSAL", "SALE_CREDIT"]);
    const reversal = entries.find((e) => e.type === "REVERSAL")!;
    expect(reversal.amountKobo).toBe(-voB.vendorNetKobo);
    expect(reversal.availableAt).toBeNull(); // still on hold like the entries it reverses
    expect(entries.reduce((sum, e) => sum + e.amountKobo, 0)).toBe(0);

    const balances = await getVendorBalances(b.vendor.id);
    expect(balances).toMatchObject({ availableKobo: 0, pendingKobo: 0, lifetimeNetKobo: 0 });

    // The other shipment is still processing, so the order stays PAID.
    expect((await getOrder(orderId)).status).toBe("PAID");
    expect(await db.notification.count({ where: { userId: customer.id, type: "order.cancelled" } })).toBe(1);
    expect(await db.notification.count({ where: { userId: admin.id, type: "refund.required" } })).toBe(1);

    // Admin records the refund.
    await markRefunded(admin.id, voB.id);
    expect((await db.vendorOrder.findUniqueOrThrow({ where: { id: voB.id } })).refundRequired).toBe(false);
    expect(await db.auditLog.count({ where: { action: "order.refund", entityId: voB.id } })).toBe(1);
    await expect(markRefunded(admin.id, voB.id)).rejects.toThrow("No refund is pending for this shipment");
  });

  it("the order becomes CANCELLED when every shipment is cancelled", async () => {
    const { a, b, admin, orderId, voA, voB } = await paidTwoVendorOrder();
    await cancelVendorOrder(a.actor, { vendorOrderId: voA.id, reason: "Out of stock locally" });
    await cancelVendorOrder(adminActor(admin), { vendorOrderId: voB.id, reason: "Fraud check failed" });
    expect((await getOrder(orderId)).status).toBe("CANCELLED");
    // Admin cancellations also notify the vendor.
    expect(await db.notification.count({ where: { userId: b.user.id, type: "order.cancelled" } })).toBe(1);
  });

  it("the order becomes COMPLETED when one shipment is delivered and the other cancelled", async () => {
    const { a, b, customer, orderId, voA, voB } = await paidTwoVendorOrder();
    await shipVendorOrder(a.actor, { vendorOrderId: voA.id, ...ship });
    await markDelivered(customerActor(customer), voA.id);
    await cancelVendorOrder(b.actor, { vendorOrderId: voB.id, reason: "Discontinued model" });
    expect((await getOrder(orderId)).status).toBe("COMPLETED");
  });

  it("cancelling an unpaid shipment does not touch stock or the ledger", async () => {
    const { vendor, actor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, stockQty: 3 });
    const customer = await createCustomer();
    const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);
    const vo = (await getOrder(placed.orderId)).vendorOrders[0];

    await cancelVendorOrder(actor, { vendorOrderId: vo.id, reason: "Cannot deliver to this area" });
    expect(await db.vendorOrder.findUniqueOrThrow({ where: { id: vo.id } })).toMatchObject({
      status: "CANCELLED",
      refundRequired: false,
    });
    expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stockQty).toBe(3);
    expect(await db.ledgerEntry.count()).toBe(0);
    expect((await getOrder(placed.orderId)).status).toBe("CANCELLED");
  });
});
