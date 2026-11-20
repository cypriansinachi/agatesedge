/**
 * Production-hardening rules: simulator lock-out, money limits, bans and
 * moderation state checks.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { simulatedGateway } from "@/lib/flutterwave";
import { MAX_AMOUNT_KOBO } from "@/lib/money";
import { setUserBanned } from "@/server/services/admin.service";
import { confirmPayment } from "@/server/services/payment.service";
import { requestPayout } from "@/server/services/payout.service";
import { moderateProduct } from "@/server/services/product.service";
import {
  checkout,
  createAdmin,
  createCustomer,
  createProduct,
  createVendor,
  fundVendor,
  getOrder,
  resetDb,
  setSettings,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
  await setSettings({ commissionBps: 1000, shippingFeeKobo: 250_000, freeShippingMinKobo: null, minPayoutKobo: 500_000 });
});

afterEach(() => {
  process.env.PAYMENTS_SIMULATED = "true";
  vi.restoreAllMocks();
});

describe("Simulator lock-out", () => {
  it("IT-32 refuses to confirm a simulated payment once the simulator is switched off", async () => {
    const { vendor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, priceKobo: 100_000 });
    const customer = await createCustomer();
    const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);

    process.env.PAYMENTS_SIMULATED = "false";
    await expect(confirmPayment({ txRef: placed.txRef, transactionId: `sim_ok_${placed.txRef}` })).rejects.toThrow(
      /Simulated payments are disabled/,
    );
    const order = await getOrder(placed.orderId);
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(await db.ledgerEntry.count()).toBe(0);
  });
});

describe("Money limits", () => {
  it("IT-33 rejects an order whose total exceeds the single-amount limit", async () => {
    const { vendor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, priceKobo: 1_500_000_000, stockQty: 5 });
    const customer = await createCustomer();
    await expect(checkout(customer, [{ productId: product.id, quantity: 2 }])).rejects.toThrow(/Orders are limited to/);
    expect(await db.order.count()).toBe(0);
  });

  it("IT-34 rejects a payout request above the single-amount limit", async () => {
    const { vendor } = await createVendor();
    await fundVendor(vendor.id, MAX_AMOUNT_KOBO);
    await fundVendor(vendor.id, 500_000_000);
    await expect(requestPayout(vendor.id, MAX_AMOUNT_KOBO + 100)).rejects.toThrow(/Payouts are limited to/);
    const ok = await requestPayout(vendor.id, MAX_AMOUNT_KOBO);
    expect(ok.amountKobo).toBe(MAX_AMOUNT_KOBO);
  });
});

describe("Bans", () => {
  it("IT-35 banning a vendor's owner suspends the store and hides its products", async () => {
    const admin = await createAdmin();
    const { user, vendor } = await createVendor();
    await db.session.create({
      data: { id: "s1", token: "t1", userId: user.id, expiresAt: new Date(Date.now() + 86_400_000) },
    });
    await setUserBanned(admin.id, user.id, true, "Selling counterfeit goods");

    const after = await db.vendorProfile.findUniqueOrThrow({ where: { id: vendor.id } });
    expect(after.status).toBe("SUSPENDED");
    expect(after.statusReason).toMatch(/counterfeit/);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);

    // Unbanning does not silently reinstate the store
    await setUserBanned(admin.id, user.id, false);
    expect((await db.vendorProfile.findUniqueOrThrow({ where: { id: vendor.id } })).status).toBe("SUSPENDED");
  });
});

describe("Moderation state checks", () => {
  it("IT-36 only submissions/rejections can be approved and only submissions/live products rejected", async () => {
    const admin = await createAdmin();
    const { vendor } = await createVendor();
    const draft = await createProduct({ vendorId: vendor.id, status: "DRAFT" });
    const archived = await createProduct({ vendorId: vendor.id, status: "ARCHIVED" });
    const pending = await createProduct({ vendorId: vendor.id, status: "PENDING_REVIEW" });
    const live = await createProduct({ vendorId: vendor.id, status: "ACTIVE" });

    await expect(moderateProduct(admin.id, draft.id, "approve")).rejects.toThrow(/cannot be approved/);
    await expect(moderateProduct(admin.id, archived.id, "approve")).rejects.toThrow(/cannot be approved/);
    await expect(moderateProduct(admin.id, draft.id, "reject", "Incomplete listing")).rejects.toThrow(/cannot be rejected/);

    await moderateProduct(admin.id, pending.id, "approve");
    await moderateProduct(admin.id, live.id, "reject", "Counterfeit suspicion");
    await moderateProduct(admin.id, live.id, "approve");

    expect((await db.product.findUniqueOrThrow({ where: { id: pending.id } })).status).toBe("ACTIVE");
    expect((await db.product.findUniqueOrThrow({ where: { id: live.id } })).status).toBe("ACTIVE");
  });
});

describe("Payment provider failures", () => {
  it("IT-37 hides provider errors from customers but records them on the payment", async () => {
    const { vendor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, priceKobo: 100_000 });
    const customer = await createCustomer();
    vi.spyOn(simulatedGateway, "initializePayment").mockRejectedValue(
      new AppError("Invalid authorization key", "GATEWAY_ERROR", 502),
    );

    await expect(checkout(customer, [{ productId: product.id, quantity: 1 }])).rejects.toThrow(
      "Payments are temporarily unavailable. Please try again in a few minutes.",
    );
    const order = await db.order.findFirstOrThrow({ where: { userId: customer.id }, include: { payments: true } });
    expect(order.status).toBe("PENDING_PAYMENT");
    expect(order.payments[0].status).toBe("FAILED");
    expect(JSON.stringify(order.payments[0].rawResponse)).toContain("Invalid authorization key");
    expect(await db.ledgerEntry.count()).toBe(0);
  });
});
