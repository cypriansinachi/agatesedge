import { AlertTriangle, Warehouse } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { ProductImage } from "@/components/shared/product-image";
import { StockEditor } from "@/components/vendor/stock-editor";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { formatNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { parseTableQuery, tableHref } from "@/lib/table";
import { cn } from "@/lib/utils";
import { VENDOR_SORTABLE } from "@/server/queries/vendor-tables";
import { countLowStock, listVendorProducts } from "@/server/services/product.service";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage(props: PageProps<"/vendor/inventory">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Inventory" description="Keep stock levels accurate so customers never buy what you don't have." />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <Inventory {...props} />
      </Suspense>
    </div>
  );
}

async function Inventory({ searchParams }: PageProps<"/vendor/inventory">) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const lowOnly = sp.low === "1";
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.products, defaultPageSize: 20 });
  const table: TableContext = { basePath: "/vendor/inventory", searchParams: sp };
  const [{ rows, total }, lowCount] = await Promise.all([
    listVendorProducts(vendor.id, { lowStock: lowOnly, q, page, pageSize, orderBy: orderBy ?? { stockQty: "asc" } }),
    countLowStock(vendor.id),
  ]);
  const visible = rows.filter((p) => p.status !== "ARCHIVED");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={tableHref("/vendor/inventory", sp, { low: null, page: null })}
          className={cn("rounded-md px-3 py-1.5 text-sm", !lowOnly ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
        >
          All products
        </Link>
        <Link
          href={tableHref("/vendor/inventory", sp, { low: "1", page: null })}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm",
            lowOnly ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          <AlertTriangle className="size-4" /> Low / out of stock ({lowCount})
        </Link>
      </div>

      <TableToolbar searchPlaceholder="Search name or SKU" exportResource="vendor-products" />

      {visible.length === 0 ? (
        <EmptyState icon={<Warehouse />} title={lowOnly ? "Everything is well stocked" : "No products yet"} />
      ) : (
        <Card className="gap-0 overflow-x-auto py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead table={table} column="name">Product</SortHead>
                <SortHead table={table} column="sku">SKU</SortHead>
                <SortHead table={table} column="status">Status</SortHead>
                <SortHead table={table} column="price" align="right">Price</SortHead>
                <SortHead table={table} column="threshold" align="right">Alert at</SortHead>
                <SortHead table={table} column="stock" align="right">In stock</SortHead>
              </TableRow>
            </TableHeader>
            <TableBody className="stagger">
              {visible.map((p) => {
                const level = p.stockQty === 0 ? "out" : p.stockQty <= p.lowStockThreshold ? "low" : "ok";
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/vendor/products/${p.id}`} className="flex items-center gap-3">
                        <ProductImage src={p.images[0]?.url} alt={p.name} className="size-10 shrink-0" sizes="40px" />
                        <div>
                          <p className="max-w-xs truncate font-medium hover:underline">{p.name}</p>
                          {level !== "ok" && (
                            <Badge variant="secondary" className={level === "out" ? "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300" : "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300"}>
                              {level === "out" ? "Out of stock" : "Low stock"}
                            </Badge>
                          )}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">{p.sku ?? "—"}</TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNaira(p.priceKobo)}</TableCell>
                    <TableCell className="text-muted-foreground text-right tabular-nums">{p.lowStockThreshold}</TableCell>
                    <TableCell className="text-right">
                      <StockEditor productId={p.id} stockQty={p.stockQty} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/vendor/inventory" searchParams={sp} showPageSize />
    </div>
  );
}
