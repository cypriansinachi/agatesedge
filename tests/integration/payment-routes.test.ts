/**
 * HTTP route handlers for Flutterwave: the webhook receiver and the browser
 * redirect callback. Handlers are invoked directly with Web Request objects.
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as callback } from "@/app/api/payments/flutterwave/callback/route";
import { POST as webhook } from "@/app/api/webhooks/flutterwave/route";
import { db } from "@/lib/db";
import { requestPayout } from "@/server/services/payout.service";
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

const WEBHOOK_URL = "http://localhost:3000/api/webhooks/flutterwave";
const CALLBACK_URL = "http://localhost:3000/api/payments/flutterwave/callback";

function webhookRequest(body: unknown, hash: string | null = process.env.FLW_SECRET_HASH!) {
  const headers = new Headers({ "content-type": "application/json" });
  if (hash !== null) headers.set("verif-hash", hash);
  return new Request(WEBHOOK_URL, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const chargeCompleted = (txRef: string, transactionId = `sim_ok_${txRef}`) => ({
  event: "charge.completed",
  data: { id: transactionId, tx_ref: txRef, status: "successful", amount: 1, currency: "NGN" },
});

beforeEach(async () => {
  await resetDb();
  await setSettings({ commissionBps: 1000, shippingFeeKobo: 250_000 });
});

async function pendingOrder() {
  const { vendor } = await createVendor();
  const product = await createProduct({ vendorId: vendor.id, priceKobo: 1_000_000, stockQty: 5 });
  const customer = await createCustomer();
  const placed = await checkout(customer, [{ productId: product.id, quantity: 1 }]);
  return { product, customer, ...placed };
}

describe("POST /api/webhooks/flutterwave", () => {
  it("rejects a request with a wrong or missing verif-hash (401) and changes nothing", async () => {
    const { orderId, txRef } = await pendingOrder();

    const wrong = await webhook(webhookRequest(chargeCompleted(txRef), "not-the-hash"));
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ error: "Invalid signature" });

    const missing = await webhook(webhookRequest(chargeCompleted(txRef), null));
    expect(missing.status).toBe(401);

    expect((await getOrder(orderId)).status).toBe("PENDING_PAYMENT");
  });

  it("a signed charge.completed event pays the order; a replay is a no-op", async () => {
    const { orderId, txRef, product } = await pendingOrder();

    const first = await webhook(webhookRequest(chargeCompleted(txRef)));
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ received: true, result: "paid" });
    expect((await getOrder(orderId)).status).toBe("PAID");
    const ledgerRows = await db.ledgerEntry.count();
    expect(ledgerRows).toBe(2);

    const replay = await webhook(webhookRequest(chargeCompleted(txRef)));
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual({ received: true, result: "already_paid" });

    expect(await db.ledgerEntry.count()).toBe(ledgerRows);
    expect(await db.orderEvent.count({ where: { status: "PROCESSING" } })).toBe(1);
    expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stockQty).toBe(4);
  });

  it("does not trust the webhook body: the provider's verification decides", async () => {
    const { orderId, txRef } = await pendingOrder();
    // Body claims success, but the transaction the provider knows about failed.
    const res = await webhook(webhookRequest(chargeCompleted(txRef, `sim_fail_${txRef}`)));
    expect(await res.json()).toEqual({ received: true, result: "failed" });
    expect((await getOrder(orderId)).status).toBe("PAYMENT_FAILED");
  });

  it("acknowledges unknown references and unrelated events without failing", async () => {
    await pendingOrder();
    const unknown = await webhook(webhookRequest(chargeCompleted("AE-000000-UNKNOWN")));
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual({ received: true, ignored: "Payment not found" });

    const other = await webhook(webhookRequest({ event: "subscription.cancelled", data: {} }));
    expect(await other.json()).toEqual({ received: true, ignored: "subscription.cancelled" });
  });

  it("returns 400 for a malformed JSON body", async () => {
    const res = await webhook(webhookRequest("{not json"));
    expect(res.status).toBe(400);
  });

  it("a transfer.completed event finalises a processing payout", async () => {
    await createAdmin();
    const { vendor } = await createVendor();
    await fundVendor(vendor.id, 1_000_000);
    const payout = await requestPayout(vendor.id, 600_000);
    await db.payout.update({ where: { id: payout.id }, data: { status: "PROCESSING" } });

    const res = await webhook(
      webhookRequest({ event: "transfer.completed", data: { id: `sim_trf_${payout.reference}`, status: "SUCCESSFUL" } }),
    );
    expect(await res.json()).toEqual({ received: true });
    expect((await db.payout.findUniqueOrThrow({ where: { id: payout.id } })).status).toBe("PAID");
  });
});

describe("GET /api/payments/flutterwave/callback", () => {
  const callbackRequest = (params: Record<string, string>) =>
    new NextRequest(`${CALLBACK_URL}?${new URLSearchParams(params).toString()}`);

  function redirectTarget(res: Response) {
    expect([302, 303, 307, 308]).toContain(res.status);
    return new URL(res.headers.get("location")!);
  }

  it("verifies the payment and redirects to the result page", async () => {
    const { orderId, txRef } = await pendingOrder();
    const res = await callback(
      callbackRequest({ status: "successful", tx_ref: txRef, transaction_id: `sim_ok_${txRef}` }),
    );
    const target = redirectTarget(res);
    expect(target.pathname).toBe("/checkout/result");
    expect(target.searchParams.get("status")).toBe("paid");
    expect(target.searchParams.get("order")).toBe(orderId);
    expect((await getOrder(orderId)).status).toBe("PAID");

    // Refreshing the result page / webhook arriving first still shows "paid".
    const again = redirectTarget(
      await callback(callbackRequest({ status: "successful", tx_ref: txRef, transaction_id: `sim_ok_${txRef}` })),
    );
    expect(again.searchParams.get("status")).toBe("paid");
  });

  it("treats a cancelled checkout as cancelled without touching the order", async () => {
    const { orderId, txRef } = await pendingOrder();
    const target = redirectTarget(await callback(callbackRequest({ status: "cancelled", tx_ref: txRef })));
    expect(target.searchParams.get("status")).toBe("cancelled");
    expect((await getOrder(orderId)).status).toBe("PENDING_PAYMENT");
  });

  it("redirects with status=error for a missing or unknown tx_ref", async () => {
    expect(redirectTarget(await callback(callbackRequest({}))).searchParams.get("status")).toBe("error");
    expect(
      redirectTarget(await callback(callbackRequest({ tx_ref: "nope", transaction_id: "sim_ok_nope" }))).searchParams.get(
        "status",
      ),
    ).toBe("error");
  });

  it("does not trust the query string status", async () => {
    const { orderId, txRef } = await pendingOrder();
    const target = redirectTarget(
      await callback(callbackRequest({ status: "successful", tx_ref: txRef, transaction_id: `sim_fail_${txRef}` })),
    );
    expect(target.searchParams.get("status")).toBe("failed");
    expect((await getOrder(orderId)).status).toBe("PAYMENT_FAILED");
  });
});
