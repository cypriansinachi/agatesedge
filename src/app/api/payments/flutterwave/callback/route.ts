/**
 * Browser redirect target after Flutterwave Standard checkout:
 *   /api/payments/flutterwave/callback?status=successful&tx_ref=...&transaction_id=...
 * The query string is NOT trusted — confirmPayment re-verifies with Flutterwave.
 */
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { refreshProductCache } from "@/server/queries/revalidate";
import { confirmPayment } from "@/server/services/payment.service";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const txRef = url.searchParams.get("tx_ref");
  const transactionId = url.searchParams.get("transaction_id");
  const status = url.searchParams.get("status");

  const result = new URL("/checkout/result", url.origin);

  if (!txRef) {
    result.searchParams.set("status", "error");
    return NextResponse.redirect(result);
  }

  const payment = await db.payment.findUnique({ where: { txRef }, select: { orderId: true } });
  if (!payment) {
    result.searchParams.set("status", "error");
    return NextResponse.redirect(result);
  }
  result.searchParams.set("order", payment.orderId);

  if (!transactionId || status === "cancelled") {
    result.searchParams.set("status", "cancelled");
    return NextResponse.redirect(result);
  }

  try {
    const outcome = await confirmPayment({ txRef, transactionId });
    if (outcome.status === "paid") refreshProductCache();
    result.searchParams.set("status", outcome.status === "already_paid" ? "paid" : outcome.status);
    if (outcome.message) result.searchParams.set("message", outcome.message);
  } catch (error) {
    console.error("[payments/callback] confirmation failed", error);
    result.searchParams.set("status", "pending");
  }
  return NextResponse.redirect(result);
}
