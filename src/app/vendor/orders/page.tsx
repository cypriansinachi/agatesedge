import { ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { parseTableQuery, tableHref } from "@/lib/table";
import { cn } from "@/lib/utils";
import type { VendorOrderStatus } from "@/generated/prisma/enums";
import { VENDOR_ORDER_STATUS_LABEL } from "@/server/domain/order-state";
import { VENDOR_SORTABLE } from "@/server/queries/vendor-tables";
import { listVendorOrders } from "@/server/services/order.service";

export const metadata: Metadata = { title: "Orders" };

const TABS: Array<{ value?: VendorOrderStatus; label: string }> = [
  { label: "All" },
  { value: "PROCESSING", label: "To ship" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
];

export default function VendorOrdersPage(props: PageProps<"/vendor/orders">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Orders" description="Paid orders containing your products. Ship promptly to keep customers happy." />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <OrdersTable {...props} />
      </Suspense>
    </div>
  );
}

async function OrdersTable({ searchParams }: PageProps<"/vendor/orders">) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const status = TABS.find((t) => t.value === sp.status)?.value;
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.orders });
  const table: TableContext = { basePath: "/vendor/orders", searchParams: sp };
  const { rows, total, statusCounts } = await listVendorOrders(vendor.id, { status, q, page, pageSize, orderBy });
  const all = (["PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] as const).reduce((a, s) => a + (statusCounts[s] ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => (
            <Link
              key={t.label}
              href={tableHref("/vendor/orders", sp, { status: t.value ?? null, page: null })}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm",
                t.value === status ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t.label} <span className="opacity-70">({t.value ? (statusCounts[t.value] ?? 0) : all})</span>
            </Link>
          ))}
        </div>
      </div>
      <TableToolbar searchPlaceholder="Search order number" exportResource="vendor-orders" />

      {rows.length === 0 ? (
        <EmptyState icon={<ShoppingBag />} title="No orders here" description="Orders appear once customers complete payment." />
      ) : (
        <Card className="gap-0 overflow-x-auto py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead table={table} column="order">Order</SortHead>
                <SortHead table={table} column="customer">Customer</SortHead>
                <SortHead table={table} column="placed">Placed</SortHead>
                <SortHead table={table} column="items" align="right">Items</SortHead>
                <SortHead table={table} column="earnings" align="right">Your earnings</SortHead>
                <SortHead table={table} column="status">Status</SortHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody className="stagger">
              {rows.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="font-medium">{o.order.orderNumber}</TableCell>
                  <TableCell>{o.order.user.name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDateTime(o.order.createdAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">{o._count.items}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNaira(o.vendorNetKobo)}</TableCell>
                  <TableCell>
                    <StatusBadge status={o.status} label={VENDOR_ORDER_STATUS_LABEL[o.status]} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant={o.status === "PROCESSING" ? "default" : "ghost"} size="sm" asChild>
                      <Link href={`/vendor/orders/${o.id}`}>{o.status === "PROCESSING" ? "Fulfil" : "View"}</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/vendor/orders" searchParams={sp} showPageSize />
    </div>
  );
}
