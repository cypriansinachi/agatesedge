/**
 * CSV export for data tables: GET /api/export/<resource>?<same filters and sort as the table>.
 * Vendor resources are always scoped to the signed-in vendor's own store;
 * admin resources require the admin role.
 */
import type { NextRequest } from "next/server";
import { formatDateTime } from "@/lib/format";
import { bpsToPercent, koboToNaira } from "@/lib/money";
import { getCurrentUser, getVendorProfileByUserId, type Role } from "@/lib/rbac";
import { parseTableQuery, type RawSearchParams, toCsv } from "@/lib/table";
import type {
  LedgerEntryType,
  OrderStatus,
  PayoutStatus,
  ProductStatus,
  VendorOrderStatus,
  VendorStatus,
} from "@/generated/prisma/enums";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { VENDOR_SORTABLE } from "@/server/queries/vendor-tables";
import { listUsers } from "@/server/services/admin.service";
import { listAuditLogs } from "@/server/services/audit.service";
import { listLedgerEntries } from "@/server/services/ledger.service";
import { listAllOrders, listVendorOrders } from "@/server/services/order.service";
import { listPayouts, listVendorPayouts } from "@/server/services/payout.service";
import { listProductsForAdmin, listVendorProducts } from "@/server/services/product.service";
import { listAllReviews } from "@/server/services/review.service";
import { listVendors } from "@/server/services/vendor.service";

const MAX_ROWS = 5000;
type Cell = string | number | null | undefined;
type Sheet = { headers: string[]; rows: Cell[][] };

const naira = (kobo: number) => koboToNaira(kobo).toFixed(2);
const date = (d: Date | null | undefined) => (d ? formatDateTime(d) : "");
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
  allowed.find((a) => a === value);

const PRODUCT_STATUSES = ["DRAFT", "PENDING_REVIEW", "ACTIVE", "REJECTED", "ARCHIVED"] as const satisfies readonly ProductStatus[];
const SHIPMENT_STATUSES = ["AWAITING_PAYMENT", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] as const satisfies readonly VendorOrderStatus[];
const ORDER_STATUSES = ["PENDING_PAYMENT", "PAID", "COMPLETED", "PAYMENT_FAILED", "CANCELLED"] as const satisfies readonly OrderStatus[];
const PAYOUT_STATUSES = ["REQUESTED", "PROCESSING", "PAID", "REJECTED", "FAILED"] as const satisfies readonly PayoutStatus[];
const VENDOR_STATUSES = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const satisfies readonly VendorStatus[];
const LEDGER_TYPES = ["SALE_CREDIT", "COMMISSION", "REVERSAL", "PAYOUT_DEBIT", "PAYOUT_REVERSAL", "ADJUSTMENT"] as const satisfies readonly LedgerEntryType[];
const ROLES = ["customer", "vendor", "admin"] as const satisfies readonly Role[];

const paging = { page: 1, pageSize: MAX_ROWS };

const vendorExports: Record<string, (vendorId: string, sp: RawSearchParams) => Promise<Sheet>> = {
  "vendor-products": async (vendorId, sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.products });
    const { rows } = await listVendorProducts(vendorId, {
      q,
      orderBy,
      status: oneOf(str(sp.status), PRODUCT_STATUSES),
      lowStock: str(sp.low) === "1",
      ...paging,
    });
    return {
      headers: ["Name", "SKU", "Category", "Status", "Price (NGN)", "Stock", "Low-stock alert", "Sold", "Updated"],
      rows: rows.map((p) => [p.name, p.sku, p.category.name, p.status, naira(p.priceKobo), p.stockQty, p.lowStockThreshold, p.soldCount, date(p.updatedAt)]),
    };
  },
  "vendor-orders": async (vendorId, sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.orders });
    const { rows } = await listVendorOrders(vendorId, { q, orderBy, status: oneOf(str(sp.status), SHIPMENT_STATUSES), ...paging });
    return {
      headers: ["Order", "Customer", "Placed", "Items", "Status", "Subtotal (NGN)", "Delivery (NGN)", "Commission %", "Commission (NGN)", "Net earnings (NGN)", "Carrier", "Tracking no."],
      rows: rows.map((o) => [
        o.order.orderNumber, o.order.user.name, date(o.order.createdAt), o._count.items, o.status, naira(o.subtotalKobo), naira(o.shippingKobo),
        bpsToPercent(o.commissionBps), naira(o.commissionKobo), naira(o.vendorNetKobo), o.carrier, o.trackingNumber,
      ]),
    };
  },
  "vendor-earnings": async (vendorId, sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.earnings });
    const { rows } = await listLedgerEntries(vendorId, 1, MAX_ROWS, { q, orderBy, type: oneOf(str(sp.type), LEDGER_TYPES) });
    return {
      headers: ["Date", "Type", "Description", "Order", "Payout", "Available from", "Amount (NGN)"],
      rows: rows.map((e) => [date(e.createdAt), e.type, e.description, e.vendorOrder?.order.orderNumber, e.payout?.reference, e.availableAt ? date(e.availableAt) : "On hold", naira(e.amountKobo)]),
    };
  },
  "vendor-payouts": async (vendorId, sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.payouts });
    const { rows } = await listVendorPayouts(vendorId, { q, orderBy, status: oneOf(str(sp.status), PAYOUT_STATUSES), ...paging });
    return {
      headers: ["Reference", "Requested", "Processed", "Bank", "Account name", "Status", "Note", "Amount (NGN)"],
      rows: rows.map((p) => [p.reference, date(p.requestedAt), date(p.processedAt), p.bankName, p.accountName, p.status, p.note, naira(p.amountKobo)]),
    };
  },
};

const adminExports: Record<string, (sp: RawSearchParams) => Promise<Sheet>> = {
  "admin-vendors": async (sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.vendors });
    const { rows } = await listVendors({ q, orderBy, status: oneOf(str(sp.status), VENDOR_STATUSES), ...paging });
    return {
      headers: ["Store", "Owner", "Owner email", "Business email", "Phone", "City", "State", "Products", "Status", "Commission %", "Applied"],
      rows: rows.map((v) => [v.storeName, v.user.name, v.user.email, v.businessEmail, v.phone, v.city, v.state, v._count.products, v.status, v.commissionBps === null ? "default" : bpsToPercent(v.commissionBps), date(v.createdAt)]),
    };
  },
  "admin-products": async (sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.products });
    const { rows } = await listProductsForAdmin({ q, orderBy, status: oneOf(str(sp.status), PRODUCT_STATUSES), ...paging });
    return {
      headers: ["Name", "Vendor", "Category", "Status", "Featured", "Price (NGN)", "Stock", "Sold", "Updated"],
      rows: rows.map((p) => [p.name, p.vendor.storeName, p.category.name, p.status, p.isFeatured ? "yes" : "no", naira(p.priceKobo), p.stockQty, p.soldCount, date(p.updatedAt)]),
    };
  },
  "admin-orders": async (sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.orders });
    const { rows } = await listAllOrders({ q, orderBy, status: oneOf(str(sp.status), ORDER_STATUSES), refundRequired: str(sp.refunds) === "1", ...paging });
    return {
      headers: ["Order", "Customer", "Email", "Vendors", "Status", "Refund pending", "Subtotal (NGN)", "Delivery (NGN)", "Total (NGN)", "Placed", "Paid"],
      rows: rows.map((o) => [
        o.orderNumber, o.user.name, o.user.email, o.vendorOrders.map((v) => v.vendor.storeName).join("; "), o.status,
        o.vendorOrders.some((v) => v.refundRequired) ? "yes" : "no", naira(o.subtotalKobo), naira(o.shippingKobo), naira(o.totalKobo), date(o.createdAt), date(o.paidAt),
      ]),
    };
  },
  "admin-payouts": async (sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.payouts });
    const { rows } = await listPayouts({ q, orderBy, status: oneOf(str(sp.status), PAYOUT_STATUSES), ...paging });
    return {
      headers: ["Reference", "Vendor", "Bank", "Account name", "Account no.", "Status", "Method", "Note", "Requested", "Processed", "Amount (NGN)"],
      rows: rows.map((p) => [p.reference, p.vendor.storeName, p.bankName, p.accountName, p.accountNumber, p.status, p.method, p.note, date(p.requestedAt), date(p.processedAt), naira(p.amountKobo)]),
    };
  },
  "admin-users": async (sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.users });
    const { rows } = await listUsers({ q, orderBy, role: oneOf(str(sp.role), ROLES), ...paging });
    return {
      headers: ["Name", "Email", "Role", "Store", "Orders", "Banned", "Ban reason", "Joined"],
      rows: rows.map((u) => [u.name, u.email, u.role, u.vendorProfile?.storeName, u._count.orders, u.banned ? "yes" : "no", u.banReason, date(u.createdAt)]),
    };
  },
  "admin-reviews": async (sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.reviews });
    const rating = Number(str(sp.rating));
    const hidden = str(sp.hidden);
    const { rows } = await listAllReviews(1, MAX_ROWS, {
      q,
      orderBy,
      rating: rating >= 1 && rating <= 5 ? rating : undefined,
      hidden: hidden === "true" || hidden === "1" ? true : hidden === "false" || hidden === "0" ? false : undefined,
    });
    return {
      headers: ["Product", "Vendor", "Customer", "Rating", "Title", "Comment", "Hidden", "Date"],
      rows: rows.map((r) => [r.product.name, r.product.vendor.storeName, r.user.name, r.rating, r.title, r.comment, r.isHidden ? "yes" : "no", date(r.createdAt)]),
    };
  },
  "admin-audit": async (sp) => {
    const { q, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.audit });
    const { rows } = await listAuditLogs({ q, orderBy, action: str(sp.action)?.slice(0, 40), ...paging });
    return {
      headers: ["Time", "Actor", "Actor email", "Action", "Entity", "Entity id", "Details"],
      rows: rows.map((l) => [date(l.createdAt), l.actor?.name ?? "System", l.actor?.email, l.action, l.entityType, l.entityId, l.metadata ? JSON.stringify(l.metadata) : ""]),
    };
  },
};

export async function GET(request: NextRequest, { params }: RouteContext<"/api/export/[resource]">) {
  const { resource } = await params;
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });

  const sp: RawSearchParams = {};
  for (const [k, v] of request.nextUrl.searchParams) sp[k] = v;

  let sheet: Sheet;
  if (Object.hasOwn(vendorExports, resource)) {
    const vendor = user.role === "vendor" ? await getVendorProfileByUserId(user.id) : null;
    if (!vendor || vendor.status !== "APPROVED") return new Response("Forbidden", { status: 403 });
    sheet = await vendorExports[resource](vendor.id, sp);
  } else if (Object.hasOwn(adminExports, resource)) {
    if (user.role !== "admin") return new Response("Forbidden", { status: 403 });
    sheet = await adminExports[resource](sp);
  } else {
    return new Response("Unknown export", { status: 404 });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  // BOM so Excel opens the file as UTF-8 (store names, the Naira sign, etc.).
  return new Response(`\uFEFF${toCsv(sheet.headers, sheet.rows)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="agatesedge-${resource}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
