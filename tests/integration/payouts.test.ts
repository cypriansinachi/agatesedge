/**
 * Vendor payouts: validation, fund reservation, approval/rejection and
 * concurrency (no double withdrawal, no double approval).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { simulatedGateway } from "@/lib/flutterwave";
import { getVendorBalances } from "@/server/services/ledger.service";
import { markDelivered, shipVendorOrder } from "@/server/services/order.service";
import {
  approvePayout,
  handleTransferWebhook,
  rejectPayout,
  requestPayout,
} from "@/server/services/payout.service";
import {
  checkout,
  createAdmin,
  createCustomer,
  createProduct,
  createVendor,
  customerActor,
  fundVendor,
  getOrder,
  payOrder,
  resetDb,
  setSettings,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
  await setSettings({ minPayoutKobo: 500_000, holdDays: 3, commissionBps: 1000, shippingFeeKobo: 250_000 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Vendor with NGN 10,000 available and an admin to process payouts. */
async function fundedVendor(amountKobo = 1_000_000) {
  const admin = await createAdmin();
  const v = await createVendor({ storeName: "Surulere Phones" });
  await fundVendor(v.vendor.id, amountKobo);
  return { admin, ...v };
}

describe("requesting a payout", () => {
  it("rejects an amount below the minimum payout", async () => {
    const { vendor } = await fundedVendor();
    await expect(requestPayout(vendor.id, 400_000)).rejects.toThrow("The minimum payout is ₦5,000");
    expect(await db.payout.count()).toBe(0);
  });

  it("rejects an amount above the available balance (held funds do not count)", async () => {
    const { vendor } = await fundedVendor(1_000_000);
    // Earnings from an undelivered shipment are pending, not withdrawable.
    await db.ledgerEntry.create({
      data: { vendorId: vendor.id, type: "SALE_CREDIT", amountKobo: 5_000_000, description: "held", availableAt: null },
    });
    await expect(requestPayout(vendor.id, 1_000_001)).rejects.toThrow("Amount exceeds your available balance");
    await expect(requestPayout(vendor.id, 2_000_000)).rejects.toThrow("Amount exceeds your available balance");
    expect(await db.payout.count()).toBe(0);
  });

  it("a valid request snapshots bank details, writes a PAYOUT_DEBIT and reduces the available balance", async () => {
    const { admin, vendor } = await fundedVendor(1_000_000);
    const payout = await requestPayout(vendor.id, 600_000);

    expect(payout).toMatchObject({
      status: "REQUESTED",
      amountKobo: 600_000,
      bankCode: "058",
      bankName: "Guaranty Trust Bank",
      accountNumber: "0123456789",
      accountName: "TEST ACCOUNT 6789",
    });
    expect(payout.reference).toMatch(/^PO-\d{6}-[A-Z0-9]{8}$/);

    const debit = await db.ledgerEntry.findFirstOrThrow({ where: { payoutId: payout.id } });
    expect(debit).toMatchObject({ type: "PAYOUT_DEBIT", amountKobo: -600_000, vendorId: vendor.id });
    expect(debit.availableAt).toBeInstanceOf(Date);

    expect(await getVendorBalances(vendor.id)).toMatchObject({
      availableKobo: 400_000,
      inFlightPayoutKobo: 600_000,
      paidOutKobo: 0,
    });
    expect(await db.notification.count({ where: { userId: admin.id, type: "payout.requested" } })).toBe(1);

    // The reserved funds cannot be requested again.
    await expect(requestPayout(vendor.id, 500_000)).rejects.toThrow("Amount exceeds your available balance");
  });

  it("a suspended store cannot request a payout", async () => {
    const { vendor } = await fundedVendor();
    await db.vendorProfile.update({ where: { id: vendor.id }, data: { status: "SUSPENDED" } });
    await expect(requestPayout(vendor.id, 500_000)).rejects.toThrow("Your store is not active");
  });

  it("two concurrent requests for the full balance: exactly one succeeds", async () => {
    const { vendor } = await fundedVendor(1_000_000);
    const results = await Promise.allSettled([requestPayout(vendor.id, 1_000_000), requestPayout(vendor.id, 1_000_000)]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.message).toBe("Amount exceeds your available balance");

    expect(await db.payout.count()).toBe(1);
    expect(await db.ledgerEntry.count({ where: { type: "PAYOUT_DEBIT" } })).toBe(1);
    expect((await getVendorBalances(vendor.id)).availableKobo).toBe(0);
  });

  it("five concurrent partial requests never overdraw the wallet", async () => {
    const { vendor } = await fundedVendor(1_500_000);
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => requestPayout(vendor.id, 500_000)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    expect((await getVendorBalances(vendor.id)).availableKobo).toBe(0);
  });
});

describe("processing a payout (admin)", () => {
  it("rejecting returns the funds with a PAYOUT_REVERSAL", async () => {
    const { admin, vendor, user } = await fundedVendor(1_000_000);
    const payout = await requestPayout(vendor.id, 600_000);

    await rejectPayout(admin.id, payout.id, "Account name does not match store owner");

    const after = await db.payout.findUniqueOrThrow({ where: { id: payout.id } });
    expect(after).toMatchObject({ status: "REJECTED", note: "Account name does not match store owner", processedById: admin.id });
    const reversal = await db.ledgerEntry.findFirstOrThrow({ where: { payoutId: payout.id, type: "PAYOUT_REVERSAL" } });
    expect(reversal.amountKobo).toBe(600_000);
    expect(await getVendorBalances(vendor.id)).toMatchObject({ availableKobo: 1_000_000, inFlightPayoutKobo: 0 });
    expect(await db.notification.count({ where: { userId: user.id, type: "payout.rejected" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "payout.reject", entityId: payout.id } })).toBe(1);

    // A rejected payout can no longer be rejected or approved.
    await expect(rejectPayout(admin.id, payout.id, "again and again")).rejects.toThrow(
      "This payout is no longer awaiting approval",
    );
    await expect(approvePayout(admin.id, payout.id, "manual")).rejects.toThrow(
      "This payout is no longer awaiting approval",
    );
    expect(await db.ledgerEntry.count({ where: { type: "PAYOUT_REVERSAL" } })).toBe(1);
  });

  it("approving a manual payout marks it PAID and keeps the debit", async () => {
    const { admin, vendor, user } = await fundedVendor(1_000_000);
    const payout = await requestPayout(vendor.id, 600_000);

    expect(await approvePayout(admin.id, payout.id, "manual")).toEqual({ status: "PAID" });

    const after = await db.payout.findUniqueOrThrow({ where: { id: payout.id } });
    expect(after).toMatchObject({ status: "PAID", method: "manual", processedById: admin.id, note: "Paid manually" });
    expect(after.processedAt).toBeInstanceOf(Date);
    expect(await getVendorBalances(vendor.id)).toMatchObject({
      availableKobo: 400_000,
      paidOutKobo: 600_000,
      inFlightPayoutKobo: 0,
    });
    expect(await db.notification.count({ where: { userId: user.id, type: "payout.paid" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "payout.paid", entityId: payout.id } })).toBe(1);
  });

  it("approving via a (simulated) Flutterwave transfer marks it PAID", async () => {
    const { admin, vendor } = await fundedVendor(1_000_000);
    const payout = await requestPayout(vendor.id, 750_000);
    const transfer = vi.spyOn(simulatedGateway, "createTransfer");

    expect(await approvePayout(admin.id, payout.id, "transfer")).toEqual({ status: "PAID" });

    expect(transfer).toHaveBeenCalledWith(
      expect.objectContaining({ reference: payout.reference, amountKobo: 750_000, bankCode: "058", accountNumber: "0123456789" }),
    );
    const after = await db.payout.findUniqueOrThrow({ where: { id: payout.id } });
    expect(after).toMatchObject({
      status: "PAID",
      method: "flutterwave_transfer",
      providerTransferId: `sim_trf_${payout.reference}`,
    });
    expect(await db.auditLog.count({ where: { action: "payout.approve", entityId: payout.id } })).toBe(1);
    expect((await getVendorBalances(vendor.id)).paidOutKobo).toBe(750_000);
  });

  it("a failed transfer marks the payout FAILED and returns the funds", async () => {
    const { admin, vendor } = await fundedVendor(1_000_000);
    const payout = await requestPayout(vendor.id, 600_000);
    vi.spyOn(simulatedGateway, "createTransfer").mockResolvedValue({ id: "sim_trf_x", status: "FAILED", raw: {} });

    expect(await approvePayout(admin.id, payout.id, "transfer")).toEqual({ status: "PROCESSING" });

    expect((await db.payout.findUniqueOrThrow({ where: { id: payout.id } })).status).toBe("FAILED");
    expect(await db.ledgerEntry.count({ where: { payoutId: payout.id, type: "PAYOUT_REVERSAL" } })).toBe(1);
    expect((await getVendorBalances(vendor.id)).availableKobo).toBe(1_000_000);
  });

  it("if the transfer cannot be initiated, the payout is released for retry", async () => {
    const { admin, vendor } = await fundedVendor(1_000_000);
    const payout = await requestPayout(vendor.id, 600_000);
    vi.spyOn(simulatedGateway, "createTransfer").mockRejectedValue(new Error("ECONNRESET"));

    await expect(approvePayout(admin.id, payout.id, "transfer")).rejects.toThrow("Transfer could not be initiated");
    expect(await db.payout.findUniqueOrThrow({ where: { id: payout.id } })).toMatchObject({
      status: "REQUESTED",
      method: null,
      processedById: null,
    });

    vi.restoreAllMocks();
    expect(await approvePayout(admin.id, payout.id, "manual")).toEqual({ status: "PAID" });
  });

  it("a pending transfer is completed by the transfer.completed webhook (idempotently)", async () => {
    const { admin, vendor } = await fundedVendor(1_000_000);
    const payout = await requestPayout(vendor.id, 600_000);
    vi.spyOn(simulatedGateway, "createTransfer").mockImplementation(async (input) => ({
      id: `sim_trf_${input.reference}`,
      status: "PENDING",
      raw: {},
    }));

    expect(await approvePayout(admin.id, payout.id, "transfer")).toEqual({ status: "PROCESSING" });
    expect((await db.payout.findUniqueOrThrow({ where: { id: payout.id } })).status).toBe("PROCESSING");
    expect((await getVendorBalances(vendor.id)).inFlightPayoutKobo).toBe(600_000);

    await handleTransferWebhook(`sim_trf_${payout.reference}`);
    await handleTransferWebhook(`sim_trf_${payout.reference}`); // replayed delivery

    expect((await db.payout.findUniqueOrThrow({ where: { id: payout.id } })).status).toBe("PAID");
    expect(await db.auditLog.count({ where: { action: "payout.paid", entityId: payout.id } })).toBe(1);
    expect(await getVendorBalances(vendor.id)).toMatchObject({ paidOutKobo: 600_000, inFlightPayoutKobo: 0 });
  });

  it("two admins approving the same payout at once: only one approval wins", async () => {
    const { admin, vendor } = await fundedVendor(1_000_000);
    const other = await createAdmin();
    const payout = await requestPayout(vendor.id, 600_000);

    const results = await Promise.allSettled([
      approvePayout(admin.id, payout.id, "manual"),
      approvePayout(other.id, payout.id, "manual"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(await db.auditLog.count({ where: { action: "payout.paid" } })).toBe(1);
  });
});

describe("end to end: sale -> delivery -> withdrawal", () => {
  it("earnings from a delivered order can be withdrawn once the hold period is over", async () => {
    await setSettings({ holdDays: 0 });
    const admin = await createAdmin();
    const { vendor, actor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id, priceKobo: 2_000_000, stockQty: 2 });
    const customer = await createCustomer();
    const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);
    await payOrder(placed.orderId);
    const vo = (await getOrder(placed.orderId)).vendorOrders[0];

    // Before delivery nothing is withdrawable.
    await expect(requestPayout(vendor.id, 500_000)).rejects.toThrow("Amount exceeds your available balance");

    await shipVendorOrder(actor, { vendorOrderId: vo.id, carrier: "Kwik", trackingNumber: "KWK-123" });
    await markDelivered(customerActor(customer), vo.id);

    const net = 2_000_000 + 250_000 - 200_000;
    expect((await getVendorBalances(vendor.id)).availableKobo).toBe(net);
    const payout = await requestPayout(vendor.id, net);
    await approvePayout(admin.id, payout.id, "transfer");
    expect(await getVendorBalances(vendor.id)).toMatchObject({ availableKobo: 0, paidOutKobo: net, lifetimeNetKobo: net });
  });
});
