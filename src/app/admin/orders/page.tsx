import { RotateCcw, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { FilterSelect, TableToolbar } from "@/components/shared/table-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrderStatus } from "@/generated/prisma/enums";
import { formatDate, timeAgo } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { parseTableQuery, tableHref } from "@/lib/table";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { ORDER_STATUS_LABEL } from "@/server/domain/order-state";
import { listAllOrders } from "@/server/services/order.service";
import { getEnumParam, getParam } from "../_lib/params";

export const metadata: Metadata = { title: "Orders" };

const STATUSES = Object.values(OrderStatus);

export default function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <OrdersContent {...props} />
    </Suspense>
  );
}

async function OrdersContent({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = getEnumParam(sp, "status", STATUSES);
  const refunds = getParam(sp, "refunds") === "1";
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.orders });
  const table: TableContext = { basePath: "/admin/orders", searchParams: sp };
  const data = await listAllOrders({ status, q, page, pageSize, orderBy, refundRequired: refunds || undefined });
  const filtered = Boolean(status || q || refunds);

  return (
    <div className="space-y-6">
      <PageHeader title="Orders" description="Every checkout across the marketplace, split into one shipment per vendor." />

      <TableToolbar searchPlaceholder="Order no., customer name or email" exportResource="admin-orders">
        <FilterSelect param="status" label="Status" options={STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABEL[s] }))} />
        <Button variant={refunds ? "default" : "outline"} className="h-8 w-fit" asChild>
          <Link href={tableHref("/admin/orders", sp, { refunds: refunds ? null : "1", page: null })} scroll={false}>
            <RotateCcw /> Refunds required
          </Link>
        </Button>
      </TableToolbar>

      {data.rows.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag />}
          title={filtered ? "No orders match these filters" : "No orders yet"}
          description={refunds ? "There are no shipments waiting for a refund." : undefined}
        />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead table={table} column="order">Order</SortHead>
                  <SortHead table={table} column="customer">Customer</SortHead>
                  <TableHead>Vendors</TableHead>
                  <SortHead table={table} column="total" align="right">Total</SortHead>
                  <SortHead table={table} column="status">Status</SortHead>
                  <TableHead>Refund</TableHead>
                  <SortHead table={table} column="placed">Placed</SortHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger">
                {data.rows.map((o) => {
                  const refundDue = o.vendorOrders.filter((v) => v.refundRequired).length;
                  return (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link href={`/admin/orders/${o.id}`} className="font-mono text-xs font-medium hover:underline">
                          {o.orderNumber}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <p>{o.user.name}</p>
                        <p className="text-muted-foreground text-xs">{o.user.email}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-72 flex-wrap gap-1">
                          {o.vendorOrders.map((v, i) => (
                            <Badge key={i} variant="outline" className="font-normal" title={v.status}>
                              {v.vendor.storeName}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{formatNaira(o.totalKobo)}</TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status]} />
                      </TableCell>
                      <TableCell>
                        {refundDue ? (
                          <Badge variant="secondary" className="bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300">
                            {refundDue > 1 ? `${refundDue} refunds due` : "Refund due"}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <p>{formatDate(o.createdAt)}</p>
                        <p className="text-muted-foreground text-xs">{timeAgo(o.createdAt)}</p>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableCard>
          <PaginationLinks page={data.page} pageSize={data.pageSize} total={data.total} basePath="/admin/orders" searchParams={sp} showPageSize />
        </>
      )}
    </div>
  );
}
