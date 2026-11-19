/**
 * Flutterwave webhook receiver.
 *  1. Authenticate: `verif-hash` header must equal FLW_SECRET_HASH.
 *  2. Never trust the body: every event is re-verified through the API.
 *  3. Idempotent: replays are safe (see payment.service / payout.service).
 */
import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { isValidWebhookSignature } from "@/lib/flutterwave";
import { refreshProductCache } from "@/server/queries/revalidate";
import { confirmPayment } from "@/server/services/payment.service";
import { handleTransferWebhook } from "@/server/services/payout.service";

interface FlwWebhookBody {
  event?: string;
  "event.type"?: string;
  data?: { id?: number | string; tx_ref?: string; reference?: string; status?: string };
}

export async function POST(request: Request) {
  if (!isValidWebhookSignature(request.headers.get("verif-hash"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let body: FlwWebhookBody;
  try {
    body = (await request.json()) as FlwWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const event = body.event ?? body["event.type"] ?? "";
  const data = body.data ?? {};

  try {
    if (event === "charge.completed" && data.id && data.tx_ref) {
      const result = await confirmPayment({ txRef: data.tx_ref, transactionId: String(data.id) });
      if (result.status === "paid") refreshProductCache();
      return NextResponse.json({ received: true, result: result.status });
    }
    if (event === "transfer.completed" && data.id) {
      await handleTransferWebhook(String(data.id));
      return NextResponse.json({ received: true });
    }
    return NextResponse.json({ received: true, ignored: event });
  } catch (error) {
    // Business errors (unknown reference etc.) are acknowledged so Flutterwave stops retrying;
    // unexpected errors return 500 so the delivery is retried later.
    if (error instanceof AppError) {
      console.warn("[webhook] ignored:", error.message);
      return NextResponse.json({ received: true, ignored: error.message });
    }
    console.error("[webhook] processing failed", error);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
