import { Check, Package, Star, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { ProductImage } from "@/components/shared/product-image";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProductStatus } from "@/generated/prisma/enums";
import { formatNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { cn } from "@/lib/utils";
import { approveProductAction, rejectProductAction, toggleFeaturedAction } from "@/server/actions/admin";
import { listProductsForAdmin } from "@/server/services/product.service";
import { getEnumParam, getParam } from "../_lib/params";

export const metadata: Metadata = { title: "Products" };

const STATUSES = [
  ProductStatus.PENDING_REVIEW,
  ProductStatus.ACTIVE,
  ProductStatus.DRAFT,
  ProductStatus.REJECTED,
  ProductStatus.ARCHIVED,
] as const;
const LABELS: Record<ProductStatus, string> = {
  PENDING_REVIEW: "Pending review",
  ACTIVE: "Active",
  DRAFT: "Draft",
  REJECTED: "Rejected",
  ARCHIVED: "Archived",
};

export default function AdminProductsPage(props: PageProps<"/admin/products">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <ProductsContent {...props} />
    </Suspense>
  );
}

async function ProductsContent({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const sp = await searchParams;
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.products });
  const table: TableContext = { basePath: "/admin/products", searchParams: sp };
  const explicitAll = getParam(sp, "status") === "ALL";
  const requested = getEnumParam(sp, "status", STATUSES);

  // With no explicit filter, open on the review queue when it has items; otherwise show everything.
  let status: ProductStatus | undefined = requested ?? (explicitAll ? undefined : ProductStatus.PENDING_REVIEW);
  let data = await listProductsForAdmin({ status, q, page, pageSize, orderBy });
  if (!requested && !explicitAll && !data.statusCounts.PENDING_REVIEW) {
    status = undefined;
    data = await listProductsForAdmin({ q, page, pageSize, orderBy });
  }
  const currentTab = status ?? "ALL";
  const allCount = Object.values(data.statusCounts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Products" description="Moderate listings submitted by vendors and curate featured products." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          basePath="/admin/products"
          current={currentTab}
          keep={sp}
          tabs={[
            ...STATUSES.map((s) => ({ value: s, label: LABELS[s], count: data.statusCounts[s] ?? 0 })),
            { value: "ALL", label: "All", count: allCount },
          ]}
        />
      </div>
      <TableToolbar searchPlaceholder="Product or store name" exportResource="admin-products" />

      {data.rows.length === 0 ? (
        <EmptyState
          icon={<Package />}
          title={q ? "No products match your search" : "Nothing here"}
          description={status === "PENDING_REVIEW" ? "The review queue is empty." : undefined}
        />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead table={table} column="name">Product</SortHead>
                  <SortHead table={table} column="vendor">Vendor / category</SortHead>
                  <SortHead table={table} column="price" align="right">Price</SortHead>
                  <SortHead table={table} column="stock" align="right">Stock</SortHead>
                  <SortHead table={table} column="status">Status</SortHead>
                  <TableHead className="text-center">Featured</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger">
                {data.rows.map((p) => {
                  const canFeature = p.status === "ACTIVE" || p.isFeatured;
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ProductImage src={p.images[0]?.url} alt={p.name} sizes="40px" className="size-10 shrink-0 rounded-md" />
                          <div className="min-w-0">
                            <Link
                              href={`/admin/products/${p.id}`}
                              className="block max-w-64 truncate font-medium hover:underline"
                              title={p.name}
                            >
                              {p.name}
                            </Link>
                            {p.sku && <p className="text-muted-foreground font-mono text-xs">{p.sku}</p>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p>{p.vendor.storeName}</p>
                        <p className="text-muted-foreground text-xs">{p.category.name}</p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNaira(p.priceKobo)}</TableCell>
                      <TableCell
                        className={cn(
                          "text-right tabular-nums",
                          p.stockQty === 0 ? "text-rose-600 dark:text-rose-400" : p.stockQty <= p.lowStockThreshold && "text-amber-600 dark:text-amber-400",
                        )}
                      >
                        {p.stockQty}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
                      </TableCell>
                      <TableCell className="text-center">
                        {canFeature ? (
                          <ActionButton
                            action={toggleFeaturedAction}
                            fields={{ id: p.id, featured: String(!p.isFeatured) }}
                            variant="ghost"
                            size="icon-sm"
                          >
                            <Star className={cn(p.isFeatured ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
                            <span className="sr-only">{p.isFeatured ? "Remove from featured" : "Feature on home page"}</span>
                          </ActionButton>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1.5">
                          {p.status === "PENDING_REVIEW" && (
                            <>
                              <ActionButton action={approveProductAction} fields={{ id: p.id }} size="sm" pendingText="Approving…">
                                <Check /> Approve
                              </ActionButton>
                              <ReasonDialogButton
                                action={rejectProductAction}
                                fields={{ id: p.id }}
                                variant="destructive"
                                size="sm"
                                title={`Reject "${p.name}"`}
                                description="The vendor sees this reason and can fix and resubmit the listing."
                                confirmLabel="Reject product"
                                placeholder="e.g. Images are watermarked / specs are incomplete"
                              >
                                <X /> Reject
                              </ReasonDialogButton>
                            </>
                          )}
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/admin/products/${p.id}`}>View</Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableCard>
          <PaginationLinks
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            basePath="/admin/products"
            searchParams={{ ...sp, status: currentTab }} showPageSize
          />
        </>
      )}
    </div>
  );
}
