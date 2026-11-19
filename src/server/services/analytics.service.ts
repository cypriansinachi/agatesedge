/**
 * Aggregate queries for vendor and admin dashboards.
 */
import { addDays, format, startOfDay, subDays } from "date-fns";
import { db } from "@/lib/db";
import { countLowStock } from "./product.service";

const FULFILLED = ["PROCESSING", "SHIPPED", "DELIVERED"] as const;

export interface DailyPoint {
  date: string; // yyyy-MM-dd
  label: string; // e.g. "13 Nov"
  revenueKobo: number;
  orders: number;
  commissionKobo?: number;
}

function fillDays(rows: Array<{ day: Date; revenue: bigint | number | null; orders: bigint | number; commission?: bigint | number | null }>, days: number): DailyPoint[] {
  const map = new Map(rows.map((r) => [format(r.day, "yyyy-MM-dd"), r]));
  const start = startOfDay(subDays(new Date(), days - 1));
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(start, i);
    const key = format(d, "yyyy-MM-dd");
    const row = map.get(key);
    return {
      date: key,
      label: format(d, "d MMM"),
      revenueKobo: Number(row?.revenue ?? 0),
      orders: Number(row?.orders ?? 0),
      ...(row && "commission" in row ? { commissionKobo: Number(row.commission ?? 0) } : { commissionKobo: 0 }),
    };
  });
}

// ---------------------------------------------------------------------------
// Vendor
// ---------------------------------------------------------------------------

export async function getVendorDashboard(vendorId: string, days = 30) {
  const since = startOfDay(subDays(new Date(), days - 1));

  const [totals, toShip, lowStock, rating, activeProducts, daily, topProducts, recentOrders] = await Promise.all([
    db.vendorOrder.aggregate({
      where: { vendorId, status: { in: [...FULFILLED] } },
      _sum: { subtotalKobo: true, vendorNetKobo: true },
      _count: { _all: true },
    }),
    db.vendorOrder.count({ where: { vendorId, status: "PROCESSING" } }),
    countLowStock(vendorId),
    db.review.aggregate({ where: { isHidden: false, product: { vendorId } }, _avg: { rating: true }, _count: { _all: true } }),
    db.product.count({ where: { vendorId, status: "ACTIVE" } }),
    db.$queryRaw<Array<{ day: Date; revenue: bigint; orders: bigint }>>`
      SELECT date_trunc('day', o."paidAt") AS day,
             SUM(vo."subtotalKobo")::bigint AS revenue,
             COUNT(*)::bigint AS orders
      FROM vendor_order vo
      JOIN "order" o ON o.id = vo."orderId"
      WHERE vo."vendorId" = ${vendorId}
        AND o."paidAt" >= ${since}
        AND vo.status IN ('PROCESSING','SHIPPED','DELIVERED')
      GROUP BY 1 ORDER BY 1`,
    db.orderItem.groupBy({
      by: ["productId", "productName"],
      where: { vendorOrder: { vendorId, status: { in: [...FULFILLED] } } },
      _sum: { quantity: true, lineTotalKobo: true },
      orderBy: { _sum: { lineTotalKobo: "desc" } },
      take: 5,
    }),
    db.vendorOrder.findMany({
      where: { vendorId, status: { not: "AWAITING_PAYMENT" } },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { order: { select: { orderNumber: true, user: { select: { name: true } } } } },
    }),
  ]);

  const orders = totals._count._all;
  const revenueKobo = totals._sum.subtotalKobo ?? 0;
  return {
    kpis: {
      revenueKobo,
      netEarningsKobo: totals._sum.vendorNetKobo ?? 0,
      orders,
      averageOrderKobo: orders ? Math.round(revenueKobo / orders / 100) * 100 : 0,
      toShip,
      lowStock,
      ratingAvg: rating._avg.rating ?? 0,
      ratingCount: rating._count._all,
      activeProducts,
    },
    daily: fillDays(daily, days),
    topProducts: topProducts.map((p) => ({
      productId: p.productId,
      name: p.productName,
      quantity: p._sum.quantity ?? 0,
      revenueKobo: p._sum.lineTotalKobo ?? 0,
    })),
    recentOrders,
  };
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function getAdminDashboard(days = 30) {
  const since = startOfDay(subDays(new Date(), days - 1));

  const [
    gmv,
    commission,
    customers,
    activeVendors,
    pendingVendors,
    pendingProducts,
    pendingPayouts,
    refunds,
    daily,
    topVendors,
    categories,
  ] = await Promise.all([
    db.order.aggregate({ where: { status: { in: ["PAID", "COMPLETED"] } }, _sum: { totalKobo: true }, _count: { _all: true } }),
    db.vendorOrder.aggregate({ where: { status: { in: [...FULFILLED] } }, _sum: { commissionKobo: true } }),
    db.user.count({ where: { role: "customer" } }),
    db.vendorProfile.count({ where: { status: "APPROVED" } }),
    db.vendorProfile.count({ where: { status: "PENDING" } }),
    db.product.count({ where: { status: "PENDING_REVIEW" } }),
    db.payout.aggregate({ where: { status: "REQUESTED" }, _sum: { amountKobo: true }, _count: { _all: true } }),
    db.vendorOrder.count({ where: { refundRequired: true } }),
    db.$queryRaw<Array<{ day: Date; revenue: bigint; orders: bigint; commission: bigint }>>`
      SELECT date_trunc('day', o."paidAt") AS day,
             SUM(vo."subtotalKobo" + vo."shippingKobo")::bigint AS revenue,
             COUNT(DISTINCT o.id)::bigint AS orders,
             SUM(vo."commissionKobo")::bigint AS commission
      FROM vendor_order vo
      JOIN "order" o ON o.id = vo."orderId"
      WHERE o."paidAt" >= ${since}
        AND vo.status IN ('PROCESSING','SHIPPED','DELIVERED')
      GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<Array<{ vendorId: string; storeName: string; revenue: bigint; orders: bigint }>>`
      SELECT v.id AS "vendorId", v."storeName" AS "storeName",
             SUM(vo."subtotalKobo")::bigint AS revenue, COUNT(*)::bigint AS orders
      FROM vendor_order vo JOIN vendor_profile v ON v.id = vo."vendorId"
      WHERE vo.status IN ('PROCESSING','SHIPPED','DELIVERED')
      GROUP BY v.id, v."storeName" ORDER BY revenue DESC LIMIT 5`,
    db.$queryRaw<Array<{ category: string; revenue: bigint }>>`
      SELECT COALESCE(parent.name, c.name) AS category, SUM(oi."lineTotalKobo")::bigint AS revenue
      FROM order_item oi
      JOIN vendor_order vo ON vo.id = oi."vendorOrderId"
      JOIN product p ON p.id = oi."productId"
      JOIN category c ON c.id = p."categoryId"
      LEFT JOIN category parent ON parent.id = c."parentId"
      WHERE vo.status IN ('PROCESSING','SHIPPED','DELIVERED')
      GROUP BY 1 ORDER BY revenue DESC LIMIT 6`,
  ]);

  return {
    kpis: {
      gmvKobo: gmv._sum.totalKobo ?? 0,
      paidOrders: gmv._count._all,
      commissionKobo: commission._sum.commissionKobo ?? 0,
      customers,
      activeVendors,
      pendingVendors,
      pendingProducts,
      pendingPayouts: pendingPayouts._count._all,
      pendingPayoutKobo: pendingPayouts._sum.amountKobo ?? 0,
      refunds,
    },
    daily: fillDays(daily, days),
    topVendors: topVendors.map((v) => ({ ...v, revenueKobo: Number(v.revenue), orders: Number(v.orders) })),
    categories: categories.map((c) => ({ category: c.category, revenueKobo: Number(c.revenue) })),
  };
}
