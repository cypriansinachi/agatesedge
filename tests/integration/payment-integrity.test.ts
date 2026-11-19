/**
 * Payment integrity: tampered amounts and overselling under concurrency.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { simulatedGateway } from "@/lib/flutterwave";
import { cancelUnpaidOrder, startPayment } from "@/server/services/order.service";
import { confirmPayment } from "@/server/services/payment.service";
import {
  buyerOf,
  checkout,
  createAdmin,
  createCustomer,
  createProduct,
  createVendor,
  getOrder,
  payOrder,
  resetDb,
  setSettings,
} from "./helpers";

/** Polls Postgres until `n` sessions in the test database are blocked waiting for a row lock. */
async function waitForLockWaiters(n: number, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const [{ waiting }] = await db.$queryRaw<Array<{ waiting: number }>>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (waiting >= n) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`Timed out waiting for ${n} blocked transaction(s)`);
}

beforeEach(async () => {
  await resetDb();
  await setSettings({ commissionBps: 1000, shippingFeeKobo: 250_000, freeShippingMinKobo: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("amount verification", () => {
  async function pendingOrder() {
    const admin = await createAdmin();
    const { vendor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, priceKobo: 2_000_000, stockQty: 3 });
    const customer = await createCustomer();
    const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);
    return { admin, product, ...placed };
  }

  it("marks the payment failed when the provider reports less than the order total", async () => {
    const { admin, product, orderId, txRef } = await pendingOrder();
    const order = await getOrder(orderId);
    expect(order.totalKobo).toBe(2_250_000);

    const verify = vi.spyOn(simulatedGateway, "verifyTransaction").mockResolvedValue({
      id: `sim_ok_${txRef}`,
      txRef,
      status: "successful",
      amountKobo: order.totalKobo - 100_000, // customer tampered with the amount
      currency: "NGN",
      raw: { tampered: true },
    });

    const result = await confirmPayment({ txRef, transactionId: `sim_ok_${txRef}` });
    expect(verify).toHaveBeenCalledWith(`sim_ok_${txRef}`);
    expect(result).toMatchObject({ status: "failed", message: "Payment amount did not match the order total" });

    const after = await getOrder(orderId);
    expect(after.status).toBe("PAYMENT_FAILED");
    expect(after.paidAt).toBeNull();
    expect(after.payments[0].status).toBe("FAILED");
    expect(after.payments[0].rawResponse).toMatchObject({ reason: "Amount or currency mismatch" });
    expect(after.vendorOrders[0].status).toBe("AWAITING_PAYMENT");
    expect(await db.ledgerEntry.count()).toBe(0);
    expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stockQty).toBe(3);

    const alerts = await db.notification.findMany({ where: { type: "payment.mismatch" } });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].userId).toBe(admin.id);
  });

  it("marks the payment failed when the currency differs", async () => {
    const { orderId, txRef } = await pendingOrder();
    const order = await getOrder(orderId);
    vi.spyOn(simulatedGateway, "verifyTransaction").mockResolvedValue({
      id: `sim_ok_${txRef}`,
      txRef,
      status: "successful",
      amountKobo: order.totalKobo,
      currency: "USD",
      raw: {},
    });
    expect((await confirmPayment({ txRef, transactionId: `sim_ok_${txRef}` })).status).toBe("failed");
    expect((await getOrder(orderId)).status).toBe("PAYMENT_FAILED");
  });

  it("accepts an overpayment (amount greater than the total)", async () => {
    const { orderId, txRef } = await pendingOrder();
    const order = await getOrder(orderId);
    vi.spyOn(simulatedGateway, "verifyTransaction").mockResolvedValue({
      id: `sim_ok_${txRef}`,
      txRef,
      status: "successful",
      amountKobo: order.totalKobo + 1,
      currency: "NGN",
      raw: {},
    });
    expect((await confirmPayment({ txRef, transactionId: `sim_ok_${txRef}` })).status).toBe("paid");
  });

  it("leaves the order untouched while the provider still reports the payment as pending", async () => {
    const { orderId, txRef } = await pendingOrder();
    vi.spyOn(simulatedGateway, "verifyTransaction").mockResolvedValue({
      id: `sim_ok_${txRef}`,
      txRef,
      status: "pending",
      amountKobo: 0,
      currency: "NGN",
      raw: {},
    });
    expect((await confirmPayment({ txRef, transactionId: `sim_ok_${txRef}` })).status).toBe("pending");
    const order = await getOrder(orderId);
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.payments[0].status).toBe("PENDING");
  });
});

describe("duplicate and late payment attempts", () => {
  async function orderWithTwoAttempts() {
    const admin = await createAdmin();
    const { vendor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, priceKobo: 1_000_000, stockQty: 5 });
    const customer = await createCustomer();
    const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);
    // The customer opens the payment page again in a second tab.
    await startPayment(placed.orderId, buyerOf(customer));
    const payments = await db.payment.findMany({ where: { orderId: placed.orderId } });
    expect(payments).toHaveLength(2);
    const second = payments.find((p) => p.txRef !== placed.txRef)!;
    return { admin, product, orderId: placed.orderId, firstRef: placed.txRef, secondRef: second.txRef };
  }

  it("a second successful attempt for a paid order is flagged to admins, not fulfilled twice", async () => {
    const { admin, product, orderId, firstRef, secondRef } = await orderWithTwoAttempts();

    expect((await confirmPayment({ txRef: firstRef, transactionId: `sim_ok_${firstRef}` })).status).toBe("paid");
    expect((await confirmPayment({ txRef: secondRef, transactionId: `sim_ok_${secondRef}` })).status).toBe("already_paid");

    const order = await getOrder(orderId);
    expect(order.status).toBe("PAID");
    expect(order.payments.map((p) => p.status)).toEqual(["SUCCESSFUL", "SUCCESSFUL"]);
    expect(await db.ledgerEntry.count({ where: { type: "SALE_CREDIT" } })).toBe(1);
    expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stockQty).toBe(4);
    const alerts = await db.notification.findMany({ where: { type: "payment.duplicate" } });
    expect(alerts.map((a) => a.userId)).toEqual([admin.id]);
  });

  it("a late failure for an abandoned attempt does not un-pay the order", async () => {
    const { orderId, firstRef, secondRef } = await orderWithTwoAttempts();
    await confirmPayment({ txRef: secondRef, transactionId: `sim_ok_${secondRef}` });

    const late = await confirmPayment({ txRef: firstRef, transactionId: `sim_fail_${firstRef}` });
    expect(late.status).toBe("failed");
    expect((await getOrder(orderId)).status).toBe("PAID");
  });
});

describe("race: customer cancels while the payment is being confirmed", () => {
  it("the late cancellation is refused, so a paid order is never cancelled without a refund", async () => {
    const { vendor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, priceKobo: 1_000_000, stockQty: 5 });
    const customer = await createCustomer();
    const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);

    // Hold a row lock on the order so payment confirmation pauses mid-transaction:
    // the payment is claimed, stock reserved and the shipment set to PROCESSING,
    // but the transaction has not committed yet.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let onLocked!: () => void;
    const locked = new Promise<void>((resolve) => (onLocked = resolve));
    const holder = db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${placed.orderId} FOR UPDATE`;
        onLocked();
        await gate;
      },
      { timeout: 60_000, maxWait: 10_000 },
    );

    let confirming: Promise<unknown> = Promise.resolve();
    let cancelling: Promise<unknown> = Promise.resolve();
    try {
      await locked;
      confirming = payOrder(placed.orderId);
      await waitForLockWaiters(1); // confirmation is blocked on the order row
      cancelling = cancelUnpaidOrder(customer.id, placed.orderId);
      await waitForLockWaiters(2); // cancellation is blocked behind the confirmation
    } finally {
      release();
      await holder;
    }
    const [confirmed, cancelled] = await Promise.allSettled([confirming, cancelling]);

    expect(confirmed).toMatchObject({ status: "fulfilled", value: { status: "paid" } });
    expect(cancelled).toMatchObject({
      status: "rejected",
      reason: { message: "This order has just been paid and can no longer be cancelled here" },
    });

    const order = await getOrder(placed.orderId);
    expect(order.payments[0].status).toBe("SUCCESSFUL");
    expect(order.status).toBe("PAID");
    expect(order.vendorOrders[0]).toMatchObject({ status: "PROCESSING", refundRequired: false });
    expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stockQty).toBe(4);
  });
});

describe("overselling protection", () => {
  it("two customers pay for the last unit at the same time: one ships, the other is cancelled for refund", async () => {
    await createAdmin();
    const { vendor } = await createVendor();
    const lastUnit = await createProduct({ vendorId: vendor.id, name: "PlayStation 5 Slim", priceKobo: 85_000_000, stockQty: 1 });
    const alice = await createCustomer({ name: "Alice Bello" });
    const bola = await createCustomer({ name: "Bola Ade" });

    // Both can check out: stock is only taken when payment is confirmed.
    const orderA = await checkout(alice, [{ productId: lastUnit.id, quantity: 1 }]);
    const orderB = await checkout(bola, [{ productId: lastUnit.id, quantity: 1 }]);

    const results = await Promise.all([payOrder(orderA.orderId), payOrder(orderB.orderId)]);
    expect(results.map((r) => r.status)).toEqual(["paid", "paid"]);
    expect(results.filter((r) => r.message === "Some items went out of stock and will be refunded")).toHaveLength(1);

    const shipments = await db.vendorOrder.findMany({ select: { status: true, refundRequired: true, cancelReason: true, orderId: true } });
    const processing = shipments.filter((s) => s.status === "PROCESSING");
    const cancelled = shipments.filter((s) => s.status === "CANCELLED");
    expect(processing).toHaveLength(1);
    expect(processing[0].refundRequired).toBe(false);
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]).toMatchObject({ refundRequired: true, cancelReason: "Out of stock when payment was confirmed" });

    const product = await db.product.findUniqueOrThrow({ where: { id: lastUnit.id } });
    expect(product.stockQty).toBe(0); // never negative
    expect(product.soldCount).toBe(1);

    // The losing order is fully cancelled; only the winning shipment earns the vendor money.
    const loser = await getOrder(cancelled[0].orderId);
    expect(loser.status).toBe("CANCELLED");
    expect(loser.payments[0].status).toBe("SUCCESSFUL"); // money was taken -> refund flagged above
    const winner = await getOrder(processing[0].orderId);
    expect(winner.status).toBe("PAID");
    const ledger = await db.ledgerEntry.findMany();
    expect(new Set(ledger.map((e) => e.vendorOrderId))).toEqual(new Set([winner.vendorOrders[0].id]));
    expect(await db.notification.count({ where: { type: "refund.required" } })).toBe(1);
  });

  it("all-or-nothing stock reservation: a short item releases the units already taken for that shipment", async () => {
    const { vendor } = await createVendor();
    const phone = await createProduct({ vendorId: vendor.id, name: "Tecno Camon 30", priceKobo: 30_000_000, stockQty: 5 });
    const charger = await createProduct({ vendorId: vendor.id, name: "Anker 65W charger", priceKobo: 3_000_000, stockQty: 1 });
    const first = await createCustomer();
    const second = await createCustomer();

    const big = await checkout(first, [
      { productId: phone.id, quantity: 2 },
      { productId: charger.id, quantity: 1 },
    ]);
    const small = await checkout(second, [{ productId: charger.id, quantity: 1 }]);

    expect((await payOrder(small.orderId)).status).toBe("paid"); // takes the only charger
    const result = await payOrder(big.orderId);
    expect(result.message).toBe("Some items went out of stock and will be refunded");

    const bigOrder = await getOrder(big.orderId);
    expect(bigOrder.vendorOrders[0]).toMatchObject({ status: "CANCELLED", refundRequired: true });
    expect(await db.product.findUniqueOrThrow({ where: { id: phone.id } })).toMatchObject({ stockQty: 5, soldCount: 0 });
    expect(await db.product.findUniqueOrThrow({ where: { id: charger.id } })).toMatchObject({ stockQty: 0, soldCount: 1 });
    expect(await db.ledgerEntry.count({ where: { vendorOrderId: bigOrder.vendorOrders[0].id } })).toBe(0);
  });

  it("in a multi-vendor order, only the shipment that ran out is cancelled", async () => {
    const a = await createVendor();
    const b = await createVendor();
    const scarce = await createProduct({ vendorId: a.vendor.id, stockQty: 1, priceKobo: 1_000_000 });
    const plenty = await createProduct({ vendorId: b.vendor.id, stockQty: 10, priceKobo: 500_000 });
    const rival = await createCustomer();
    const customer = await createCustomer();

    const mine = await checkout(customer, [
      { productId: scarce.id, quantity: 1 },
      { productId: plenty.id, quantity: 1 },
    ]);
    const theirs = await checkout(rival, [{ productId: scarce.id, quantity: 1 }]);
    await payOrder(theirs.orderId);
    await payOrder(mine.orderId);

    const order = await getOrder(mine.orderId);
    expect(order.status).toBe("PAID");
    const byVendor = Object.fromEntries(order.vendorOrders.map((v) => [v.vendorId, v]));
    expect(byVendor[a.vendor.id]).toMatchObject({ status: "CANCELLED", refundRequired: true });
    expect(byVendor[b.vendor.id]).toMatchObject({ status: "PROCESSING", refundRequired: false });

    // The unfulfilled item stays in the cart; the purchased one is removed.
    const cartItems = await db.cartItem.findMany({ where: { cart: { userId: customer.id } } });
    expect(cartItems.map((i) => i.productId)).toEqual([scarce.id]);
  });
});
