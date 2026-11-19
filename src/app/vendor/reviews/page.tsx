import { MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { FormDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, RatingStars } from "@/components/shared/misc";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { FilterSelect, TableToolbar } from "@/components/shared/table-toolbar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";
import { requireVendor } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { replyReviewAction } from "@/server/actions/vendor";
import { listVendorReviews } from "@/server/services/review.service";

export const metadata: Metadata = { title: "Reviews" };

export default function VendorReviewsPage(props: PageProps<"/vendor/reviews">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Reviews" description="What customers say about your products. Replies are shown publicly." />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <Reviews {...props} />
      </Suspense>
    </div>
  );
}

async function Reviews({ searchParams }: PageProps<"/vendor/reviews">) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const { q, page, pageSize } = parseTableQuery(sp);
  const rating = [1, 2, 3, 4, 5].find((r) => String(r) === sp.rating);
  const { rows, total } = await listVendorReviews(vendor.id, page, pageSize, { q, rating });

  return (
    <div className="stagger space-y-3">
      <TableToolbar searchPlaceholder="Search by product">
        <FilterSelect param="rating" label="Rating" options={[5, 4, 3, 2, 1].map((r) => ({ value: String(r), label: `${r} star${r > 1 ? "s" : ""}` }))} />
      </TableToolbar>
      {total === 0 && (
        <EmptyState
          icon={<MessageSquareText />}
          title={q || rating ? "No reviews match" : "No reviews yet"}
          description={q || rating ? "Try a different search or filter." : "Customers can review items after delivery."}
        />
      )}
      {rows.map((r) => (
        <Card key={r.id}>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RatingStars value={r.rating} />
                {r.title && <span className="font-medium">{r.title}</span>}
                {r.isHidden && <Badge variant="secondary">Hidden by admin</Badge>}
              </div>
              <span className="text-muted-foreground text-xs">
                {r.user.name} · {formatDate(r.createdAt)}
              </span>
            </div>
            <Link href={`/products/${r.product.slug}`} className="text-primary text-sm hover:underline">
              {r.product.name}
            </Link>
            <p className="text-sm">{r.comment}</p>
            {r.vendorReply && (
              <div className="bg-muted/60 rounded-lg p-3 text-sm">
                <p className="mb-1 text-xs font-medium">Your reply</p>
                {r.vendorReply}
              </div>
            )}
            <FormDialogButton
              action={replyReviewAction}
              title="Reply to review"
              trigger={r.vendorReply ? "Edit reply" : "Reply"}
              variant="outline"
              size="sm"
              submitLabel="Post reply"
            >
              <input type="hidden" name="reviewId" value={r.id} />
              <div className="grid gap-1.5">
                <Label htmlFor={`reply-${r.id}`}>Your public reply</Label>
                <Textarea id={`reply-${r.id}`} name="reply" rows={4} defaultValue={r.vendorReply ?? ""} maxLength={1000} />
              </div>
            </FormDialogButton>
          </CardContent>
        </Card>
      ))}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/vendor/reviews" searchParams={sp} showPageSize />
    </div>
  );
}
