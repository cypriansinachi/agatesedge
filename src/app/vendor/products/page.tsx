import { Package, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { ProductImage } from "@/components/shared/product-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { timeAgo } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { parseTableQuery, tableHref } from "@/lib/table";
import { cn } from "@/lib/utils";
import type { ProductStatus } from "@/generated/prisma/enums";
import { VENDOR_SORTABLE } from "@/server/queries/vendor-tables";
import { listVendorProducts } from "@/server/services/product.service";

export const metadata: Metadata = { title: "Products" };

const TABS: Array<{ value?: ProductStatus; label: string }> = [
  { label: "All" },
  { value: "ACTIVE", label: "Live" },
  { value: "PENDING_REVIEW", label: "In review" },
  { value: "DRAFT", label: "Drafts" },
  { value: "REJECTED", label: "Rejected" },
  { value: "ARCHIVED", label: "Archived" },
];

const SORTABLE = VENDOR_SORTABLE.products;

export default function VendorProductsPage(props: PageProps<"/vendor/products">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Create and manage your catalog."
        actions={
          <Button asChild>
            <Link href="/vendor/products/new">
              <Plus /> Add product
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <ProductsTable {...props} />
      </Suspense>
    </div>
  );
}

async function ProductsTable({ searchParams }: PageProps<"/vendor/products">) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const status = TABS.find((t) => t.value === sp.status)?.value;
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: SORTABLE });
  const table: TableContext = { basePath: "/vendor/products", searchParams: sp };
  const { rows, total, statusCounts } = await listVendorProducts(vendor.id, { status, q, page, pageSize, orderBy });
  const all = Object.values(statusCounts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => {
            const count = t.value ? (statusCounts[t.value] ?? 0) : all;
            const active = t.value === status;
            return (
              <Link
                key={t.label}
                href={tableHref("/vendor/products", sp, { status: t.value ?? null, page: null })}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                )}
              >
                {t.label} <span className="opacity-70">({count})</span>
              </Link>
            );
          })}
        </div>
      </div>
      <TableToolbar searchPlaceholder="Search name or SKU" exportResource="vendor-products" />

      {rows.length === 0 ? (
        <EmptyState
          icon={<Package />}
          title={all === 0 ? "No products yet" : "No products match"}
          description={all === 0 ? "Add your first product to start selling." : "Try a different filter."}
          action={
            all === 0 ? (
              <Button asChild>
                <Link href="/vendor/products/new">Add product</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="gap-0 overflow-x-auto py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead table={table} column="name">Product</SortHead>
                <SortHead table={table} column="category">Category</SortHead>
                <SortHead table={table} column="price" align="right">Price</SortHead>
                <SortHead table={table} column="stock" align="right">Stock</SortHead>
                <SortHead table={table} column="sold" align="right">Sold</SortHead>
                <SortHead table={table} column="status">Status</SortHead>
                <SortHead table={table} column="updated">Updated</SortHead>
              </TableRow>
            </TableHeader>
            <TableBody className="stagger">
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link href={`/vendor/products/${p.id}`} className="flex items-center gap-3">
                      <ProductImage src={p.images[0]?.url} alt={p.name} className="size-10 shrink-0" sizes="40px" />
                      <span className="max-w-xs truncate font-medium hover:underline">{p.name}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.category.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNaira(p.priceKobo)}</TableCell>
                  <TableCell className={cn("text-right tabular-nums", p.stockQty <= p.lowStockThreshold && "font-medium text-amber-600 dark:text-amber-400")}>
                    {p.stockQty}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{p.soldCount}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} label={p.status === "PENDING_REVIEW" ? "In review" : p.status === "ACTIVE" ? "Live" : undefined} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{timeAgo(p.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/vendor/products" searchParams={sp} showPageSize />
    </div>
  );
}
