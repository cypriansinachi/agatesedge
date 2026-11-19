import { Eye, EyeOff, MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, RatingStars, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { FilterSelect, TableToolbar } from "@/components/shared/table-toolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { cn } from "@/lib/utils";
import { hideReviewAction } from "@/server/actions/admin";
import { listAllReviews } from "@/server/services/review.service";
import { getParam } from "../_lib/params";

export const metadata: Metadata = { title: "Reviews" };

export default function AdminReviewsPage(props: PageProps<"/admin/reviews">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <ReviewsContent {...props} />
    </Suspense>
  );
}

async function ReviewsContent({ searchParams }: PageProps<"/admin/reviews">) {
  await requireAdmin();
  const sp = await searchParams;
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.reviews });
  const table: TableContext = { basePath: "/admin/reviews", searchParams: sp };
  const ratingParam = Number(getParam(sp, "rating"));
  const rating = ratingParam >= 1 && ratingParam <= 5 ? ratingParam : undefined;
  const hiddenParam = getParam(sp, "hidden");
  const hidden = hiddenParam === "true" ? true : hiddenParam === "false" ? false : undefined;
  const data = await listAllReviews(page, pageSize, { q, rating, hidden, orderBy });
  const filtered = Boolean(q || rating || hidden !== undefined);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews"
        description="Hide abusive or off-topic reviews. Hidden reviews are excluded from product ratings."
      />

      <TableToolbar searchPlaceholder="Product, customer or comment" exportResource="admin-reviews">
        <FilterSelect param="rating" label="Rating" options={[5, 4, 3, 2, 1].map((r) => ({ value: String(r), label: `${r} star${r > 1 ? "s" : ""}` }))} />
        <FilterSelect
          param="hidden"
          label="Visibility"
          options={[
            { value: "false", label: "Visible" },
            { value: "true", label: "Hidden" },
          ]}
        />
      </TableToolbar>

      {data.rows.length === 0 ? (
        <EmptyState
          icon={<MessageSquareText />}
          title={filtered ? "No reviews match" : "No reviews yet"}
          description={filtered ? "Try a different search or filter." : "Customers can review items once their shipment is delivered."}
        />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead table={table} column="product">Product</SortHead>
                  <SortHead table={table} column="customer">Customer</SortHead>
                  <SortHead table={table} column="rating">Rating</SortHead>
                  <TableHead>Review</TableHead>
                  <SortHead table={table} column="visibility">Visibility</SortHead>
                  <SortHead table={table} column="date">Date</SortHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger">
                {data.rows.map((r) => (
                  <TableRow key={r.id} className={cn(r.isHidden && "bg-muted/30")}>
                    <TableCell>
                      <Link
                        href={`/admin/products/${r.productId}`}
                        className="block max-w-56 truncate font-medium hover:underline"
                        title={r.product.name}
                      >
                        {r.product.name}
                      </Link>
                      <p className="text-muted-foreground text-xs">{r.product.vendor.storeName}</p>
                    </TableCell>
                    <TableCell>
                      <p>{r.user.name}</p>
                      <p className="text-muted-foreground text-xs">{r.user.email}</p>
                    </TableCell>
                    <TableCell>
                      <RatingStars value={r.rating} />
                    </TableCell>
                    <TableCell className="min-w-64 whitespace-normal">
                      <div className={cn("max-w-md", r.isHidden && "opacity-60")}>
                        {r.title && <p className="font-medium">{r.title}</p>}
                        <p className="text-muted-foreground line-clamp-2 text-sm" title={r.comment}>
                          {r.comment}
                        </p>
                        {r.vendorReply && (
                          <p className="mt-1 line-clamp-1 text-xs">
                            <span className="font-medium">Vendor reply:</span>{" "}
                            <span className="text-muted-foreground">{r.vendorReply}</span>
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.isHidden ? "ARCHIVED" : "ACTIVE"} label={r.isHidden ? "Hidden" : "Visible"} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(r.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <ActionButton
                        action={hideReviewAction}
                        fields={{ id: r.id, hidden: String(!r.isHidden) }}
                        variant={r.isHidden ? "outline" : "ghost"}
                        size="sm"
                      >
                        {r.isHidden ? (
                          <>
                            <Eye /> Unhide
                          </>
                        ) : (
                          <>
                            <EyeOff /> Hide
                          </>
                        )}
                      </ActionButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <PaginationLinks page={data.page} pageSize={data.pageSize} total={data.total} basePath="/admin/reviews" searchParams={sp} showPageSize />
        </>
      )}
    </div>
  );
}
