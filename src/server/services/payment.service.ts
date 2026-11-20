/**
 * Payment confirmation. Called from BOTH the browser redirect callback and the
 * Flutterwave webhook, so it must be idempotent: the first caller to flip the
 * Payment row to SUCCESSFUL (a conditional update) performs fulfilment; every
 * later caller sees "already_paid" and does nothing.
 */
import { db, type Prisma } from "@/lib/db";
import { paymentsSimulated } from "@/lib/env";
import { AppError, NotFoundError } from "@/lib/errors";
import { flutterwaveGateway, getGateway, simulatedGateway, type VerifiedTransaction } from "@/lib/flutterwave";
import { bpsToPercent, formatNaira } from "@/lib/money";
import { deriveOrderStatus } from "../domain/order-state";
import { emailUser, notify, notifyAdmins } from "./notification.service";
import { reserveStock } from "./order.service";
import { pluralize } from "@/lib/format";

export type ConfirmStatus = "paid" | "already_paid" | "failed" | "pending";

export interface ConfirmResult {
  status: ConfirmStatus;
  orderId: string;
  message?: string;
}

function gatewayFor(provider: string) {
  if (provider === "simulated") {
    // Never let a simulated payment be "confirmed" once the simulator is switched off
    // (otherwise a crafted callback with transaction_id=sim_ok_<ref> could mark it paid).
    if (!paymentsSimulated()) throw new AppError("Simulated payments are disabled", "PAYMENT_MISMATCH", 400);
    return simulatedGateway;
  }
  return provider === "flutterwave" ? flutterwaveGateway : getGateway();
}

export async function confirmPayment(input: { txRef?: string | null; transactionId: string }): Promise<ConfirmResult> {
  let payment = input.txRef ? await db.payment.findUnique({ where: { txRef: input.txRef } }) : null;
  if (input.txRef && !payment) throw new NotFoundError("Payment");

  // Never trust the redirect/webhook payload: ask the provider for the truth.
  const gateway = payment ? gatewayFor(payment.provider) : getGateway();
  const verified = await gateway.verifyTransaction(input.transactionId);

  payment ??= await db.payment.findUnique({ where: { txRef: verified.txRef } });
  if (!payment) throw new NotFoundError("Payment");
  if (verified.txRef !== payment.txRef) {
    throw new AppError("Transaction reference mismatch", "PAYMENT_MISMATCH", 400);
  }
  if (payment.status === "SUCCESSFUL") return { status: "already_paid", orderId: payment.orderId };

  if (verified.status === "pending") return { status: "pending", orderId: payment.orderId };

  if (verified.status === "failed") {
    await markPaymentFailed(payment.id, payment.orderId, verified, "Payment was not successful");
    return { status: "failed", orderId: payment.orderId, message: "Payment was not successful" };
  }

  if (verified.currency !== payment.currency || verified.amountKobo < payment.amountKobo) {
    await markPaymentFailed(payment.id, payment.orderId, verified, "Amount or currency mismatch");
    await notifyAdmins(db, {
      type: "payment.mismatch",
      title: "Payment amount mismatch",
      body: `Payment ${payment.txRef} expected ${formatNaira(payment.amountKobo)} ${payment.currency} but received ${formatNaira(verified.amountKobo)} ${verified.currency}.`,
      link: `/admin/orders/${payment.orderId}`,
    });
    return { status: "failed", orderId: payment.orderId, message: "Payment amount did not match the order total" };
  }

  return fulfilPaidOrder(payment.id, verified);
}

async function markPaymentFailed(paymentId: string, orderId: string, verified: VerifiedTransaction, reason: string) {
  await db.$transaction(async (tx) => {
    const res = await tx.payment.updateMany({
      where: { id: paymentId, status: "PENDING" },
      data: {
        status: "FAILED",
        providerTxId: verified.id,
        verifiedAt: new Date(),
        rawResponse: { reason, verified: verified.raw } as object,
      },
    });
    if (res.count > 0) {
      await tx.order.updateMany({ where: { id: orderId, status: "PENDING_PAYMENT" }, data: { status: "PAYMENT_FAILED" } });
    }
  });
}

async function fulfilPaidOrder(paymentId: string, verified: VerifiedTransaction): Promise<ConfirmResult> {
  const outcome = await db.$transaction(async (tx) => {
    // ---- Idempotency guard -------------------------------------------------
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: { not: "SUCCESSFUL" } },
      data: {
        status: "SUCCESSFUL",
        providerTxId: verified.id,
        verifiedAt: new Date(),
        rawResponse: verified.raw as object,
      },
    });
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (claimed.count === 0) return { kind: "already_paid" as const, orderId: payment.orderId };

    const order = await tx.order.findUniqueOrThrow({
      where: { id: payment.orderId },
      include: {
        user: { select: { email: true, name: true } },
        vendorOrders: { include: { items: true, vendor: { select: { userId: true, storeName: true } } } },
      },
    });

    // ---- Duplicate payment for an order that is already settled -----------
    if (order.status === "PAID" || order.status === "COMPLETED") {
      await notifyAdmins(tx, {
        type: "payment.duplicate",
        title: "Duplicate payment received",
        body: `Order ${order.orderNumber} received an extra payment (${payment.txRef}). Refund it from the Flutterwave dashboard.`,
        link: `/admin/orders/${order.id}`,
      });
      return { kind: "already_paid" as const, orderId: order.id };
    }

    const now = new Date();
    const orderWasCancelled = order.status === "CANCELLED";
    const confirmed: typeof order.vendorOrders = [];
    const failed: typeof order.vendorOrders = [];

    for (const vo of order.vendorOrders) {
      if (orderWasCancelled || vo.status !== "AWAITING_PAYMENT") {
        // Money arrived for a shipment that was cancelled before payment completed.
        await tx.vendorOrder.update({ where: { id: vo.id }, data: { refundRequired: true } });
        failed.push(vo);
        continue;
      }

      const ok = await reserveStock(tx, vo.items);
      if (!ok) {
        await tx.vendorOrder.update({
          where: { id: vo.id },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
            cancelReason: "Out of stock when payment was confirmed",
            refundRequired: true,
          },
        });
        await tx.orderEvent.create({
          data: { vendorOrderId: vo.id, status: "CANCELLED", note: "Cancelled automatically: out of stock" },
        });
        failed.push(vo);
        continue;
      }

      await tx.vendorOrder.update({ where: { id: vo.id }, data: { status: "PROCESSING" } });
      await tx.orderEvent.create({
        data: { vendorOrderId: vo.id, status: "PROCESSING", note: "Payment confirmed" },
      });

      // Vendor earnings are held (availableAt = null) until delivery.
      const entries: Prisma.LedgerEntryCreateManyInput[] = [
        {
          vendorId: vo.vendorId,
          vendorOrderId: vo.id,
          type: "SALE_CREDIT",
          amountKobo: vo.subtotalKobo + vo.shippingKobo,
          description: `Sale — order ${order.orderNumber}`,
        },
      ];
      if (vo.commissionKobo > 0) {
        entries.push({
          vendorId: vo.vendorId,
          vendorOrderId: vo.id,
          type: "COMMISSION",
          amountKobo: -vo.commissionKobo,
          description: `Platform commission (${bpsToPercent(vo.commissionBps)}%) — order ${order.orderNumber}`,
        });
      }
      await tx.ledgerEntry.createMany({ data: entries });
      confirmed.push(vo);
    }

    const shipments = await tx.vendorOrder.findMany({ where: { orderId: order.id }, select: { status: true } });
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: orderWasCancelled ? "CANCELLED" : deriveOrderStatus("PAID", shipments.map((s) => s.status)),
        paidAt: now,
      },
    });

    // Remove purchased items from the cart.
    const purchasedIds = confirmed.flatMap((vo) => vo.items.map((i) => i.productId)).filter((id): id is string => !!id);
    if (purchasedIds.length) {
      await tx.cartItem.deleteMany({ where: { cart: { userId: order.userId }, productId: { in: purchasedIds } } });
    }

    // In-app notifications
    await notify(tx, [
      {
        userId: order.userId,
        type: "order.paid",
        title: "Payment received",
        body: `We received your payment for order ${order.orderNumber}.`,
        link: `/account/orders/${order.id}`,
      },
      ...confirmed.map((vo) => ({
        userId: vo.vendor.userId,
        type: "order.new",
        title: "New order received",
        body: `Order ${order.orderNumber}: ${pluralize(vo.items.length, "item")}, ${formatNaira(vo.subtotalKobo)}. Please ship promptly.`,
        link: `/vendor/orders/${vo.id}`,
      })),
    ]);
    if (failed.length) {
      await notifyAdmins(tx, {
        type: "refund.required",
        title: "Refund required",
        body: `Order ${order.orderNumber} was paid but ${pluralize(failed.length, "shipment")} could not be fulfilled.`,
        link: `/admin/orders/${order.id}`,
      });
    }

    return { kind: "paid" as const, orderId: order.id, order, confirmed, failed };
  });

  if (outcome.kind === "already_paid") return { status: "already_paid", orderId: outcome.orderId };

  emailUser(outcome.order.user.email, `Order ${outcome.order.orderNumber} confirmed`, {
    heading: `Thanks for your order, ${outcome.order.user.name.split(" ")[0]}!`,
    body: `We received your payment of ${formatNaira(outcome.order.totalKobo)}. ${
      outcome.failed.length ? "Some items were out of stock and will be refunded. " : ""
    }We'll let you know when your items ship.`,
    ctaLabel: "View order",
    ctaHref: `/account/orders/${outcome.order.id}`,
  });

  return {
    status: "paid",
    orderId: outcome.orderId,
    message: outcome.failed.length ? "Some items went out of stock and will be refunded" : undefined,
  };
}

/** Admin tool: re-checks a pending payment with the provider (e.g. webhook missed). */
export async function reverifyPayment(paymentId: string): Promise<ConfirmResult> {
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new NotFoundError("Payment");
  if (payment.status === "SUCCESSFUL") return { status: "already_paid", orderId: payment.orderId };
  const gateway = gatewayFor(payment.provider);
  const tx = payment.providerTxId
    ? await gateway.verifyTransaction(payment.providerTxId)
    : await gateway.verifyByReference(payment.txRef);
  if (!tx) return { status: "pending", orderId: payment.orderId, message: "No transaction found at the provider yet" };
  return confirmPayment({ txRef: payment.txRef, transactionId: tx.id });
}
