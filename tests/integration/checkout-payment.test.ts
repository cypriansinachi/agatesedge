/**
 * Checkout -> payment -> fulfilment happy path, plus the guard rails around it.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addToCart, getCart } from "@/server/services/cart.service";
import { getVendorBalances } from "@/server/services/ledger.service";
import { cancelUnpaidOrder, placeOrder, startPayment } from "@/server/services/order.service";
import { confirmPayment } from "@/server/services/payment.service";
import {
  buyerOf,
  checkout,
  createAddress,
  createAdmin,
  createCustomer,
  createProduct,
  createVendor,
  getOrder,
  resetDb,
  setSettings,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
  await setSettings({ commissionBps: 1000, shippingFeeKobo: 250_000, freeShippingMinKobo: null, holdDays: 3 });
});

async function twoVendorScenario() {
  const a = await createVendor({ storeName: "Ikeja Computers" });
  const b = await createVendor({ storeName: "Yaba Audio", commissionBps: 500 }); // 5% override
  const laptop = await createProduct({ vendorId: a.vendor.id, name: "HP EliteBook 840", priceKobo: 1_500_000, stockQty: 5 });
  const mouse = await createProduct({ vendorId: a.vendor.id, name: "Logitech M185", priceKobo: 250_000, stockQty: 10 });
  const earbuds = await createProduct({ vendorId: b.vendor.id, name: "Oraimo FreePods", priceKobo: 333_333, stockQty: 4 });
  const customer = await createCustomer({ name: "Chidi Okeke" });
  return { a, b, laptop, mouse, earbuds, customer };
}

describe("checkout and payment (multi-vendor)", () => {
  it("places a split order, then a confirmed payment fulfils every shipment", async () => {
    const { a, b, laptop, mouse, earbuds, customer } = await twoVendorScenario();

    await addToCart(customer.id, laptop.id, 2);
    await addToCart(customer.id, mouse.id, 1);
    await addToCart(customer.id, earbuds.id, 1);
    const address = await createAddress(customer.id);

    const placed = await placeOrder(buyerOf(customer), { addressId: address.id, notes: "Call on arrival" });
    expect(placed.checkoutUrl).toMatch(/^http:\/\/localhost:3000\/checkout\/simulate\?tx_ref=/);

    // ---- Order is created unpaid and split per vendor --------------------------
    let order = await getOrder(placed.orderId);
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.vendorOrders).toHaveLength(2);
    expect(order.subtotalKobo).toBe(3_583_333);
    expect(order.shippingKobo).toBe(500_000);
    expect(order.totalKobo).toBe(4_083_333);
    expect(order.shippingAddress).toMatchObject({ city: "Lekki", state: "Lagos" });

    const voA = order.vendorOrders.find((v) => v.vendorId === a.vendor.id)!;
    const voB = order.vendorOrders.find((v) => v.vendorId === b.vendor.id)!;
    expect(voA).toMatchObject({
      status: "AWAITING_PAYMENT",
      subtotalKobo: 3_250_000,
      shippingKobo: 250_000,
      commissionBps: 1000,
      commissionKobo: 325_000,
      vendorNetKobo: 3_175_000,
    });
    expect(voA.items).toHaveLength(2);
    expect(voB).toMatchObject({
      status: "AWAITING_PAYMENT",
      subtotalKobo: 333_333,
      commissionBps: 500,
      commissionKobo: 16_667,
      vendorNetKobo: 333_333 + 250_000 - 16_667,
    });

    expect(order.payments).toHaveLength(1);
    const payment = order.payments[0];
    expect(payment).toMatchObject({ status: "PENDING", provider: "simulated", amountKobo: 4_083_333 });

    // Stock is not taken until payment is confirmed.
    expect((await db.product.findUniqueOrThrow({ where: { id: laptop.id } })).stockQty).toBe(5);

    // ---- Payment confirmation --------------------------------------------------
    const result = await confirmPayment({ txRef: payment.txRef, transactionId: `sim_ok_${payment.txRef}` });
    expect(result).toEqual({ status: "paid", orderId: order.id, message: undefined });

    order = await getOrder(placed.orderId);
    expect(order.status).toBe("PAID");
    expect(order.paidAt).toBeInstanceOf(Date);
    expect(order.vendorOrders.map((v) => v.status)).toEqual(["PROCESSING", "PROCESSING"]);
    expect(order.payments[0]).toMatchObject({ status: "SUCCESSFUL", providerTxId: `sim_ok_${payment.txRef}` });

    const stock = Object.fromEntries(
      (await db.product.findMany({ select: { id: true, stockQty: true, soldCount: true } })).map((p) => [p.id, p]),
    );
    expect(stock[laptop.id]).toMatchObject({ stockQty: 3, soldCount: 2 });
    expect(stock[mouse.id]).toMatchObject({ stockQty: 9, soldCount: 1 });
    expect(stock[earbuds.id]).toMatchObject({ stockQty: 3, soldCount: 1 });

    // ---- Vendor ledger: earnings are credited but held until delivery ----------
    const ledger = await db.ledgerEntry.findMany({ orderBy: [{ vendorId: "asc" }, { type: "asc" }] });
    expect(ledger).toHaveLength(4);
    for (const entry of ledger) expect(entry.availableAt).toBeNull();
    const entriesFor = (vendorId: string) =>
      Object.fromEntries(ledger.filter((e) => e.vendorId === vendorId).map((e) => [e.type, e.amountKobo]));
    expect(entriesFor(a.vendor.id)).toEqual({ SALE_CREDIT: 3_500_000, COMMISSION: -325_000 });
    expect(entriesFor(b.vendor.id)).toEqual({ SALE_CREDIT: 583_333, COMMISSION: -16_667 });

    const balancesA = await getVendorBalances(a.vendor.id);
    expect(balancesA).toMatchObject({ availableKobo: 0, pendingKobo: 3_175_000, lifetimeNetKobo: 3_175_000 });

    // ---- Side effects -----------------------------------------------------------
    expect((await getCart(customer.id)).items).toHaveLength(0);
    const events = await db.orderEvent.findMany({ where: { vendorOrderId: voA.id }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.status)).toEqual(["AWAITING_PAYMENT", "PROCESSING"]);
    const notified = await db.notification.findMany({ select: { userId: true, type: true } });
    expect(notified).toEqual(
      expect.arrayContaining([
        { userId: customer.id, type: "order.paid" },
        { userId: a.user.id, type: "order.new" },
        { userId: b.user.id, type: "order.new" },
      ]),
    );
  });

  it("applies the free-shipping threshold per vendor shipment", async () => {
    await setSettings({ freeShippingMinKobo: 3_000_000 });
    const { a, b, laptop, earbuds, customer } = await twoVendorScenario();
    const { orderId } = await checkout(customer, [
      { productId: laptop.id, quantity: 2 },
      { productId: earbuds.id, quantity: 1 },
    ]);
    const order = await getOrder(orderId);
    expect(order.vendorOrders.find((v) => v.vendorId === a.vendor.id)!.shippingKobo).toBe(0);
    expect(order.vendorOrders.find((v) => v.vendorId === b.vendor.id)!.shippingKobo).toBe(250_000);
    expect(order.totalKobo).toBe(3_000_000 + 333_333 + 250_000);
  });

  it("rejects checkout with an empty cart or someone else's address", async () => {
    const { laptop, customer } = await twoVendorScenario();
    const myAddress = await createAddress(customer.id);
    await expect(placeOrder(buyerOf(customer), { addressId: myAddress.id })).rejects.toThrow("Your cart is empty");

    const stranger = await createCustomer();
    const strangersAddress = await createAddress(stranger.id);
    await addToCart(customer.id, laptop.id, 1);
    await expect(placeOrder(buyerOf(customer), { addressId: strangersAddress.id })).rejects.toThrow(
      "Select a delivery address",
    );
    expect(await db.order.count()).toBe(0);
  });

  it("rejects checkout when the cart asks for more than is in stock", async () => {
    const { laptop, customer } = await twoVendorScenario();
    await addToCart(customer.id, laptop.id, 3);
    await db.product.update({ where: { id: laptop.id }, data: { stockQty: 2 } });
    const address = await createAddress(customer.id);
    await expect(placeOrder(buyerOf(customer), { addressId: address.id })).rejects.toThrow(
      "Some items in your cart need attention before checkout",
    );
    const cart = await getCart(customer.id);
    expect(cart.issues).toEqual([expect.objectContaining({ productId: laptop.id, message: "Only 2 left in stock" })]);
  });

  it("caps cart quantities and blocks buying your own or unavailable products", async () => {
    const { a, laptop, customer } = await twoVendorScenario();
    expect(await addToCart(customer.id, laptop.id, 50)).toEqual({ quantity: 5 }); // capped at stock
    await expect(addToCart(a.user.id, laptop.id, 1)).rejects.toThrow("You cannot buy your own product");
    await expect(addToCart(customer.id, laptop.id, 0)).rejects.toThrow("Invalid quantity");

    const draft = await createProduct({ vendorId: a.vendor.id, status: "PENDING_REVIEW" });
    await expect(addToCart(customer.id, draft.id, 1)).rejects.toThrow("Product not found");

    const soldOut = await createProduct({ vendorId: a.vendor.id, stockQty: 0 });
    await expect(addToCart(customer.id, soldOut.id, 1)).rejects.toThrow("This product is out of stock");
  });
});

describe("payment confirmation is idempotent", () => {
  async function paidOnceScenario() {
    const { a, laptop, earbuds, customer } = await twoVendorScenario();
    const placed = await checkout(customer, [
      { productId: laptop.id, quantity: 1 },
      { productId: earbuds.id, quantity: 2 },
    ]);
    return { a, laptop, earbuds, customer, ...placed };
  }

  it("a second confirmation returns already_paid and writes nothing new", async () => {
    const { txRef, orderId, laptop } = await paidOnceScenario();
    const input = { txRef, transactionId: `sim_ok_${txRef}` };

    expect((await confirmPayment(input)).status).toBe("paid");
    const ledgerAfterFirst = await db.ledgerEntry.count();
    const notificationsAfterFirst = await db.notification.count();

    expect(await confirmPayment(input)).toEqual({ status: "already_paid", orderId });
    expect(await db.ledgerEntry.count()).toBe(ledgerAfterFirst);
    expect(ledgerAfterFirst).toBe(4);
    expect(await db.notification.count()).toBe(notificationsAfterFirst);
    expect((await db.product.findUniqueOrThrow({ where: { id: laptop.id } })).stockQty).toBe(4);
  });

  it("five concurrent confirmations (redirect + webhook retries) fulfil the order exactly once", async () => {
    const { txRef, orderId, laptop, earbuds } = await paidOnceScenario();
    const input = { txRef, transactionId: `sim_ok_${txRef}` };

    const results = await Promise.all(Array.from({ length: 5 }, () => confirmPayment(input)));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual(["already_paid", "already_paid", "already_paid", "already_paid", "paid"]);

    expect(await db.ledgerEntry.count()).toBe(4);
    expect(await db.ledgerEntry.count({ where: { type: "SALE_CREDIT" } })).toBe(2);
    expect(await db.orderEvent.count({ where: { status: "PROCESSING" } })).toBe(2);
    expect(await db.product.findUniqueOrThrow({ where: { id: laptop.id } })).toMatchObject({ stockQty: 4, soldCount: 1 });
    expect(await db.product.findUniqueOrThrow({ where: { id: earbuds.id } })).toMatchObject({ stockQty: 2, soldCount: 2 });
    expect((await getOrder(orderId)).status).toBe("PAID");
  });

  it("rejects a transaction id that belongs to a different payment reference", async () => {
    const first = await paidOnceScenario();
    const other = await createCustomer();
    const second = await checkout(other, [{ productId: first.laptop.id, quantity: 1 }]);

    // Replaying order #2's successful transaction against order #1's reference must not pay order #1.
    await expect(
      confirmPayment({ txRef: first.txRef, transactionId: `sim_ok_${second.txRef}` }),
    ).rejects.toMatchObject({ code: "PAYMENT_MISMATCH" });
    expect((await getOrder(first.orderId)).status).toBe("PENDING_PAYMENT");
  });

  it("rejects an unknown payment reference", async () => {
    await expect(confirmPayment({ txRef: "AE-000000-NOPE", transactionId: "sim_ok_AE-000000-NOPE" })).rejects.toThrow(
      "Payment not found",
    );
  });
});

describe("failed and retried payments", () => {
  it("a failed payment marks the order PAYMENT_FAILED and a retry can still succeed", async () => {
    const { laptop, customer } = await twoVendorScenario();
    const first = await checkout(customer, [{ productId: laptop.id, quantity: 1 }]);

    const failed = await confirmPayment({ txRef: first.txRef, transactionId: `sim_fail_${first.txRef}` });
    expect(failed).toMatchObject({ status: "failed", message: "Payment was not successful" });

    let order = await getOrder(first.orderId);
    expect(order.status).toBe("PAYMENT_FAILED");
    expect(order.payments[0].status).toBe("FAILED");
    expect(order.vendorOrders[0].status).toBe("AWAITING_PAYMENT");
    expect(await db.ledgerEntry.count()).toBe(0);
    expect((await db.product.findUniqueOrThrow({ where: { id: laptop.id } })).stockQty).toBe(5);

    // Customer tries again: a new Payment attempt and the order is pending again.
    const retry = await startPayment(first.orderId, buyerOf(customer));
    expect(retry.checkoutUrl).toContain("/checkout/simulate");
    order = await getOrder(first.orderId);
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.payments).toHaveLength(2);
    const second = order.payments.find((p) => p.txRef !== first.txRef)!;
    expect(second.status).toBe("PENDING");

    expect((await confirmPayment({ txRef: second.txRef, transactionId: `sim_ok_${second.txRef}` })).status).toBe("paid");
    order = await getOrder(first.orderId);
    expect(order.status).toBe("PAID");
    expect(order.vendorOrders[0].status).toBe("PROCESSING");
  });

  it("refuses to start a payment for a paid order or another customer's order", async () => {
    const { laptop, customer } = await twoVendorScenario();
    const placed = await checkout(customer, [{ productId: laptop.id, quantity: 1 }]);

    const intruder = await createCustomer();
    await expect(startPayment(placed.orderId, buyerOf(intruder))).rejects.toThrow("Order not found");

    await confirmPayment({ txRef: placed.txRef, transactionId: `sim_ok_${placed.txRef}` });
    await expect(startPayment(placed.orderId, buyerOf(customer))).rejects.toThrow("This order is not awaiting payment");
  });

  it("re-checks stock before taking a retry payment", async () => {
    const { laptop, customer } = await twoVendorScenario();
    const placed = await checkout(customer, [{ productId: laptop.id, quantity: 2 }]);
    await confirmPayment({ txRef: placed.txRef, transactionId: `sim_fail_${placed.txRef}` });
    await db.product.update({ where: { id: laptop.id }, data: { stockQty: 1 } });
    await expect(startPayment(placed.orderId, buyerOf(customer))).rejects.toThrow(
      "is no longer available in the quantity ordered",
    );
  });

  it("flags a refund when money arrives for an order the customer already cancelled", async () => {
    await createAdmin();
    const { laptop, customer } = await twoVendorScenario();
    const placed = await checkout(customer, [{ productId: laptop.id, quantity: 1 }]);

    await cancelUnpaidOrder(customer.id, placed.orderId);
    let order = await getOrder(placed.orderId);
    expect(order.status).toBe("CANCELLED");
    expect(order.vendorOrders[0].status).toBe("CANCELLED");

    // The customer completed the hosted checkout in another tab anyway.
    const result = await confirmPayment({ txRef: placed.txRef, transactionId: `sim_ok_${placed.txRef}` });
    expect(result.status).toBe("paid");
    order = await getOrder(placed.orderId);
    expect(order.status).toBe("CANCELLED");
    expect(order.vendorOrders[0]).toMatchObject({ status: "CANCELLED", refundRequired: true });
    expect(await db.ledgerEntry.count()).toBe(0);
    expect((await db.product.findUniqueOrThrow({ where: { id: laptop.id } })).stockQty).toBe(5);
    expect(await db.notification.count({ where: { type: "refund.required" } })).toBe(1);
  });

  it("only lets the owner cancel an unpaid order", async () => {
    const { laptop, customer } = await twoVendorScenario();
    const placed = await checkout(customer, [{ productId: laptop.id, quantity: 1 }]);
    const intruder = await createCustomer();
    await expect(cancelUnpaidOrder(intruder.id, placed.orderId)).rejects.toThrow("Order not found");

    await confirmPayment({ txRef: placed.txRef, transactionId: `sim_ok_${placed.txRef}` });
    await expect(cancelUnpaidOrder(customer.id, placed.orderId)).rejects.toThrow(
      "Only unpaid orders can be cancelled here",
    );
  });
});
