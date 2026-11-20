/**
 * Checkout, order splitting and shipment fulfilment.
 */
import { db, type Prisma, type Tx } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { AppError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { getGateway } from "@/lib/flutterwave";
import { generateOrderNumber, pluralize, randomSuffix } from "@/lib/format";
import { formatNaira, MAX_AMOUNT_KOBO } from "@/lib/money";
import type { OrderStatus, VendorOrderStatus } from "@/generated/prisma/enums";
import { releaseDate } from "../domain/ledger";
import { assertTransition, deriveOrderStatus } from "../domain/order-state";
import { type PricingLine, quoteCheckout } from "../domain/pricing";
import { getCart } from "./cart.service";
import { emailUser, notify, notifyAdmins } from "./notification.service";
import { getPricingSettings, getSettings } from "./settings.service";

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export async function getCheckoutQuote(userId: string) {
  const cart = await getCart(userId);
  const settings = await getPricingSettings();
  const lines: PricingLine[] = cart.items.map((i) => ({
    productId: i.product.id,
    vendorId: i.product.vendorId,
    name: i.product.name,
    image: i.product.images[0]?.url ?? null,
    unitPriceKobo: i.product.priceKobo,
    quantity: i.quantity,
  }));
  const overrides = Object.fromEntries(cart.items.map((i) => [i.product.vendorId, i.product.vendor.commissionBps]));
  const vendorNames = Object.fromEntries(cart.items.map((i) => [i.product.vendorId, i.product.vendor.storeName]));
  return { cart, quote: quoteCheckout(lines, settings, overrides), vendorNames };
}

interface Buyer {
  id: string;
  email: string;
  name: string;
}

/** Creates the order (one VendorOrder per vendor) and starts payment. */
export async function placeOrder(buyer: Buyer, input: { addressId: string; notes?: string }) {
  const { cart, quote } = await getCheckoutQuote(buyer.id);
  if (cart.items.length === 0) throw new AppError("Your cart is empty");
  if (cart.issues.length > 0) throw new AppError("Some items in your cart need attention before checkout");
  if (quote.totalKobo > MAX_AMOUNT_KOBO) {
    throw new AppError(`Orders are limited to ${formatNaira(MAX_AMOUNT_KOBO)}. Please split your purchase into smaller orders.`);
  }

  const address = await db.address.findFirst({ where: { id: input.addressId, userId: buyer.id } });
  if (!address) throw new AppError("Select a delivery address");

  const order = await db.order.create({
    data: {
      orderNumber: generateOrderNumber(),
      userId: buyer.id,
      subtotalKobo: quote.subtotalKobo,
      shippingKobo: quote.shippingKobo,
      totalKobo: quote.totalKobo,
      shippingAddress: {
        fullName: address.fullName,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
      },
      contactEmail: buyer.email,
      contactPhone: address.phone,
      notes: input.notes,
      vendorOrders: {
        create: quote.groups.map((g) => ({
          vendorId: g.vendorId,
          subtotalKobo: g.subtotalKobo,
          shippingKobo: g.shippingKobo,
          commissionBps: g.commissionBps,
          commissionKobo: g.commissionKobo,
          vendorNetKobo: g.vendorNetKobo,
          items: {
            create: g.items.map((i) => ({
              productId: i.productId,
              productName: i.name,
              productImage: i.image,
              unitPriceKobo: i.unitPriceKobo,
              quantity: i.quantity,
              lineTotalKobo: i.lineTotalKobo,
            })),
          },
          events: { create: { status: "AWAITING_PAYMENT", note: "Order placed", actorId: buyer.id } },
        })),
      },
    },
  });

  const { checkoutUrl } = await startPayment(order.id, buyer);
  return { orderId: order.id, orderNumber: order.orderNumber, checkoutUrl };
}

/** Creates a Payment attempt for an unpaid order and returns the hosted checkout URL. */
export async function startPayment(orderId: string, buyer: Buyer) {
  const order = await db.order.findFirst({
    where: { id: orderId, userId: buyer.id },
    include: { vendorOrders: { include: { items: { include: { product: { select: { stockQty: true, status: true } } } } } } },
  });
  if (!order) throw new NotFoundError("Order");
  if (order.status !== "PENDING_PAYMENT" && order.status !== "PAYMENT_FAILED") {
    throw new AppError("This order is not awaiting payment");
  }
  // Re-check availability before taking the customer's money.
  for (const item of order.vendorOrders.flatMap((v) => v.items)) {
    if (!item.product || item.product.status !== "ACTIVE" || item.product.stockQty < item.quantity) {
      throw new AppError(`"${item.productName}" is no longer available in the quantity ordered`);
    }
  }

  const gateway = getGateway();
  const txRef = `${order.orderNumber}-${randomSuffix(4).toUpperCase()}`;
  const payment = await db.payment.create({
    data: { orderId: order.id, provider: gateway.name, txRef, amountKobo: order.totalKobo },
  });

  try {
    const { checkoutUrl } = await gateway.initializePayment({
      txRef,
      amountKobo: order.totalKobo,
      customer: { email: buyer.email, name: buyer.name, phone: order.contactPhone },
      redirectUrl: `${appUrl()}/api/payments/flutterwave/callback`,
      description: `Payment for order ${order.orderNumber}`,
      meta: { orderId: order.id },
    });
    await db.payment.update({ where: { id: payment.id }, data: { checkoutUrl } });
    if (order.status === "PAYMENT_FAILED") {
      await db.order.update({ where: { id: order.id }, data: { status: "PENDING_PAYMENT" } });
    }
    return { checkoutUrl };
  } catch (error) {
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", rawResponse: { error: error instanceof Error ? error.message : String(error) } },
    });
    // Provider/configuration errors (e.g. an invalid API key) are for the operator,
    // not the customer: log the detail (also stored on the Payment row) and show a friendly message.
    if (error instanceof AppError && error.code !== "GATEWAY_ERROR") throw error;
    console.error("[payments] could not start checkout:", error instanceof Error ? error.message : error);
    throw new AppError("Payments are temporarily unavailable. Please try again in a few minutes.");
  }
}

/** Customer cancels an order that has not been paid. */
export async function cancelUnpaidOrder(userId: string, orderId: string) {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id: orderId, userId }, include: { vendorOrders: true } });
    if (!order) throw new NotFoundError("Order");
    if (order.status !== "PENDING_PAYMENT" && order.status !== "PAYMENT_FAILED") {
      throw new AppError("Only unpaid orders can be cancelled here");
    }
    const now = new Date();
    for (const vo of order.vendorOrders) {
      // Conditional update: if a payment confirmation moved this shipment to PROCESSING
      // after we read the order (race with the webhook/redirect), refuse instead of
      // cancelling a paid shipment without a refund.
      const res = await tx.vendorOrder.updateMany({
        where: { id: vo.id, status: { in: ["AWAITING_PAYMENT", "CANCELLED"] } },
        data: { status: "CANCELLED", cancelledAt: now, cancelReason: "Cancelled by customer before payment" },
      });
      if (res.count === 0) throw new AppError("This order has just been paid and can no longer be cancelled here");
      await tx.orderEvent.create({
        data: { vendorOrderId: vo.id, status: "CANCELLED", note: "Cancelled by customer", actorId: userId },
      });
    }
    await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
  });
}

// ---------------------------------------------------------------------------
// Stock helpers
// ---------------------------------------------------------------------------

/**
 * Atomically decrements stock for every item. Uses a conditional update
 * (stockQty >= qty) so concurrent checkouts can never oversell. Returns false
 * (and restores anything already taken) if any item is short.
 */
export async function reserveStock(
  tx: Tx,
  items: Array<{ productId: string | null; quantity: number }>,
): Promise<boolean> {
  const taken: Array<{ productId: string; quantity: number }> = [];
  for (const item of items) {
    if (!item.productId) continue;
    const res = await tx.product.updateMany({
      where: { id: item.productId, stockQty: { gte: item.quantity } },
      data: { stockQty: { decrement: item.quantity }, soldCount: { increment: item.quantity } },
    });
    if (res.count === 0) {
      await restock(tx, taken);
      return false;
    }
    taken.push({ productId: item.productId, quantity: item.quantity });
  }
  return true;
}

export async function restock(tx: Tx, items: Array<{ productId: string | null; quantity: number }>) {
  for (const item of items) {
    if (!item.productId) continue;
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { stockQty: { increment: item.quantity }, soldCount: { decrement: item.quantity } },
    });
  }
}

export async function syncOrderStatus(tx: Tx, orderId: string): Promise<OrderStatus> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { status: true, vendorOrders: { select: { status: true } } },
  });
  const next = deriveOrderStatus(order.status, order.vendorOrders.map((v) => v.status));
  if (next !== order.status) await tx.order.update({ where: { id: orderId }, data: { status: next } });
  return next;
}

// ---------------------------------------------------------------------------
// Fulfilment (vendor / customer / admin)
// ---------------------------------------------------------------------------

export type Actor =
  | { kind: "vendor"; userId: string; vendorId: string }
  | { kind: "customer"; userId: string }
  | { kind: "admin"; userId: string };

const vendorOrderWithContext = {
  order: { select: { id: true, orderNumber: true, userId: true, user: { select: { email: true, name: true } } } },
  items: true,
  vendor: { select: { userId: true, storeName: true } },
} satisfies Prisma.VendorOrderInclude;

async function loadForActor(tx: Tx, vendorOrderId: string, actor: Actor) {
  const vo = await tx.vendorOrder.findUnique({ where: { id: vendorOrderId }, include: vendorOrderWithContext });
  if (!vo) throw new NotFoundError("Order");
  if (actor.kind === "vendor" && vo.vendorId !== actor.vendorId) throw new ForbiddenError();
  if (actor.kind === "customer" && vo.order.userId !== actor.userId) throw new ForbiddenError();
  return vo;
}

export async function shipVendorOrder(
  actor: Extract<Actor, { kind: "vendor" | "admin" }>,
  input: { vendorOrderId: string; carrier: string; trackingNumber: string },
) {
  const vo = await db.$transaction(async (tx) => {
    const vo = await loadForActor(tx, input.vendorOrderId, actor);
    assertTransition(vo.status, "SHIPPED");
    const claimed = await tx.vendorOrder.updateMany({
      where: { id: vo.id, status: vo.status },
      data: { status: "SHIPPED", shippedAt: new Date(), carrier: input.carrier, trackingNumber: input.trackingNumber },
    });
    if (claimed.count === 0) throw new AppError("This order was updated by someone else. Refresh and try again.");
    await tx.orderEvent.create({
      data: {
        vendorOrderId: vo.id,
        status: "SHIPPED",
        note: `Shipped via ${input.carrier} (tracking ${input.trackingNumber})`,
        actorId: actor.userId,
      },
    });
    await notify(tx, {
      userId: vo.order.userId,
      type: "order.shipped",
      title: "Your order is on the way",
      body: `${vo.vendor.storeName} shipped part of order ${vo.order.orderNumber}.`,
      link: `/account/orders/${vo.order.id}`,
    });
    return vo;
  });
  emailUser(vo.order.user.email, `Order ${vo.order.orderNumber} has shipped`, {
    heading: "Your order is on the way",
    body: `${vo.vendor.storeName} shipped your items via ${input.carrier}. Tracking number: ${input.trackingNumber}.`,
    ctaLabel: "Track order",
    ctaHref: `/account/orders/${vo.order.id}`,
  });
}

export async function markDelivered(actor: Actor, vendorOrderId: string) {
  await db.$transaction(async (tx) => {
    const vo = await loadForActor(tx, vendorOrderId, actor);
    assertTransition(vo.status, "DELIVERED");
    const now = new Date();
    const claimed = await tx.vendorOrder.updateMany({
      where: { id: vo.id, status: vo.status },
      data: { status: "DELIVERED", deliveredAt: now },
    });
    if (claimed.count === 0) throw new AppError("This order was updated by someone else. Refresh and try again.");

    // Start the hold period on this shipment's earnings.
    const settings = await getSettings(tx);
    await tx.ledgerEntry.updateMany({
      where: { vendorOrderId: vo.id, availableAt: null },
      data: { availableAt: releaseDate(now, settings.holdDays) },
    });
    await tx.orderEvent.create({
      data: {
        vendorOrderId: vo.id,
        status: "DELIVERED",
        note: actor.kind === "customer" ? "Delivery confirmed by customer" : "Marked as delivered",
        actorId: actor.userId,
      },
    });
    await syncOrderStatus(tx, vo.orderId);

    const notes = [];
    if (actor.kind !== "customer") {
      notes.push({
        userId: vo.order.userId,
        type: "order.delivered",
        title: "Order delivered",
        body: `Your items from ${vo.vendor.storeName} were delivered. Leave a review!`,
        link: `/account/orders/${vo.order.id}`,
      });
    }
    notes.push({
      userId: vo.vendor.userId,
      type: "order.delivered",
      title: "Shipment delivered",
      body: `Order ${vo.order.orderNumber} was delivered. Earnings will be available after ${pluralize(settings.holdDays, "day")}.`,
      link: `/vendor/orders/${vo.id}`,
    });
    await notify(tx, notes);
  });
}

/**
 * Cancels a shipment before it ships. If it was already paid, stock is
 * returned, the vendor's earnings are reversed and the shipment is flagged for refund.
 */
export async function cancelVendorOrder(
  actor: Extract<Actor, { kind: "vendor" | "admin" }>,
  input: { vendorOrderId: string; reason: string },
) {
  const vo = await db.$transaction(async (tx) => {
    const vo = await loadForActor(tx, input.vendorOrderId, actor);
    assertTransition(vo.status, "CANCELLED");
    const wasPaid = vo.status !== "AWAITING_PAYMENT";
    const claimed = await tx.vendorOrder.updateMany({
      where: { id: vo.id, status: vo.status },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: input.reason,
        refundRequired: wasPaid,
      },
    });
    if (claimed.count === 0) throw new AppError("This order was updated by someone else. Refresh and try again.");

    if (wasPaid) {
      await restock(tx, vo.items);
      await reverseEarnings(tx, vo.id, vo.vendorId, `Reversal — order ${vo.order.orderNumber} cancelled`);
    }
    await tx.orderEvent.create({
      data: {
        vendorOrderId: vo.id,
        status: "CANCELLED",
        note: `Cancelled by ${actor.kind}: ${input.reason}`,
        actorId: actor.userId,
      },
    });
    await syncOrderStatus(tx, vo.orderId);
    await notify(tx, {
      userId: vo.order.userId,
      type: "order.cancelled",
      title: "Part of your order was cancelled",
      body: `${vo.vendor.storeName} items in order ${vo.order.orderNumber} were cancelled.${wasPaid ? " A refund will be processed." : ""}`,
      link: `/account/orders/${vo.order.id}`,
    });
    if (actor.kind === "admin") {
      await notify(tx, {
        userId: vo.vendor.userId,
        type: "order.cancelled",
        title: "Order cancelled by admin",
        body: `Order ${vo.order.orderNumber} was cancelled: ${input.reason}`,
        link: `/vendor/orders/${vo.id}`,
      });
    }
    if (wasPaid) {
      await notifyAdmins(tx, {
        type: "refund.required",
        title: "Refund required",
        body: `Shipment from ${vo.vendor.storeName} on order ${vo.order.orderNumber} was cancelled after payment (${formatNaira(vo.subtotalKobo + vo.shippingKobo)}).`,
        link: `/admin/orders/${vo.orderId}`,
      });
    }
    return { ...vo, wasPaid };
  });
  emailUser(vo.order.user.email, `Update on order ${vo.order.orderNumber}`, {
    heading: "Part of your order was cancelled",
    body: `Items from ${vo.vendor.storeName} were cancelled. Reason: ${input.reason}.${vo.wasPaid ? " You will be refunded for these items." : ""}`,
    ctaLabel: "View order",
    ctaHref: `/account/orders/${vo.order.id}`,
  });
}

/** Writes a single REVERSAL entry cancelling everything earned on a shipment. */
export async function reverseEarnings(tx: Tx, vendorOrderId: string, vendorId: string, description: string) {
  const agg = await tx.ledgerEntry.aggregate({ where: { vendorOrderId }, _sum: { amountKobo: true } });
  const net = agg._sum.amountKobo ?? 0;
  if (net === 0) return;
  const held = await tx.ledgerEntry.findFirst({ where: { vendorOrderId, availableAt: null } });
  await tx.ledgerEntry.create({
    data: {
      vendorId,
      vendorOrderId,
      type: "REVERSAL",
      amountKobo: -net,
      description,
      availableAt: held ? null : new Date(),
    },
  });
}

/** Admin marks a refund as processed (done in the Flutterwave dashboard). */
export async function markRefunded(adminId: string, vendorOrderId: string) {
  await db.$transaction(async (tx) => {
    const vo = await tx.vendorOrder.findUnique({ where: { id: vendorOrderId } });
    if (!vo) throw new NotFoundError("Shipment");
    if (!vo.refundRequired) throw new AppError("No refund is pending for this shipment");
    await tx.vendorOrder.update({ where: { id: vo.id }, data: { refundRequired: false } });
    await tx.orderEvent.create({
      data: { vendorOrderId: vo.id, status: vo.status, note: "Refund processed", actorId: adminId },
    });
    await tx.auditLog.create({
      data: { actorId: adminId, action: "order.refund", entityType: "VendorOrder", entityId: vo.id },
    });
  });
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export async function listCustomerOrders(userId: string, page = 1, pageSize = 10) {
  const where = { userId };
  const [rows, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        vendorOrders: {
          select: {
            id: true,
            status: true,
            vendor: { select: { storeName: true } },
            items: { select: { productName: true, productImage: true, quantity: true }, take: 3 },
          },
        },
      },
    }),
    db.order.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export async function getCustomerOrder(userId: string, orderId: string) {
  return db.order.findFirst({
    where: { id: orderId, userId },
    include: {
      payments: { orderBy: { createdAt: "desc" } },
      vendorOrders: {
        orderBy: { createdAt: "asc" },
        include: {
          vendor: { select: { storeName: true, slug: true, phone: true } },
          items: { include: { review: { select: { id: true, rating: true } }, product: { select: { slug: true } } } },
          events: { orderBy: { createdAt: "asc" } },
        },
      },
    },
  });
}

export async function listVendorOrders(
  vendorId: string,
  {
    status,
    page = 1,
    pageSize = 20,
    q,
    orderBy,
  }: { status?: VendorOrderStatus; page?: number; pageSize?: number; q?: string; orderBy?: Prisma.VendorOrderOrderByWithRelationInput },
) {
  const where: Prisma.VendorOrderWhereInput = {
    vendorId,
    ...(status ? { status } : { status: { not: "AWAITING_PAYMENT" } }),
    ...(q ? { order: { orderNumber: { contains: q, mode: "insensitive" } } } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.vendorOrder.findMany({
      where,
      orderBy: orderBy ?? { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        order: { select: { orderNumber: true, createdAt: true, user: { select: { name: true } } } },
        _count: { select: { items: true } },
      },
    }),
    db.vendorOrder.count({ where }),
    db.vendorOrder.groupBy({ by: ["status"], where: { vendorId }, _count: { _all: true } }),
  ]);
  const statusCounts = Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<
    Record<VendorOrderStatus, number>
  >;
  return { rows, total, page, pageSize, statusCounts };
}

export async function getVendorOrder(vendorId: string, vendorOrderId: string) {
  return db.vendorOrder.findFirst({
    where: { id: vendorOrderId, vendorId },
    include: {
      order: {
        select: {
          id: true,
          orderNumber: true,
          createdAt: true,
          paidAt: true,
          shippingAddress: true,
          contactEmail: true,
          contactPhone: true,
          notes: true,
          user: { select: { name: true } },
        },
      },
      items: { include: { product: { select: { slug: true, sku: true } } } },
      events: { orderBy: { createdAt: "asc" } },
      ledgerEntries: { orderBy: { createdAt: "asc" } },
    },
  });
}

export async function listAllOrders({
  status,
  q,
  page = 1,
  pageSize = 20,
  refundRequired,
  orderBy,
}: {
  orderBy?: Prisma.OrderOrderByWithRelationInput;
  status?: OrderStatus;
  q?: string;
  page?: number;
  pageSize?: number;
  refundRequired?: boolean;
}) {
  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(refundRequired ? { vendorOrders: { some: { refundRequired: true } } } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { user: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: orderBy ?? { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { name: true, email: true } },
        vendorOrders: { select: { status: true, refundRequired: true, vendor: { select: { storeName: true } } } },
      },
    }),
    db.order.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export async function getOrderForAdmin(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      payments: { orderBy: { createdAt: "desc" } },
      vendorOrders: {
        include: {
          vendor: { select: { id: true, storeName: true, slug: true } },
          items: true,
          events: { orderBy: { createdAt: "asc" } },
          ledgerEntries: { orderBy: { createdAt: "asc" } },
        },
      },
    },
  });
}
