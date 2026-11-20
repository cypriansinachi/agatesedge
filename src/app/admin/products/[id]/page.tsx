import { AlertTriangle, Check, EyeOff, ExternalLink, ImageOff, Star, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, DetailList, StatRow } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, Price, RatingStars, SectionCard, StatusBadge } from "@/components/shared/misc";
import { ProductImage } from "@/components/shared/product-image";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { formatDateTime, titleCase } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { approveProductAction, rejectProductAction, toggleFeaturedAction } from "@/server/actions/admin";
import { formatSpecValue, parseSpecTemplate, parseSpecValues } from "@/server/domain/specs";
import { getProductForAdmin } from "@/server/services/product.service";

export const metadata: Metadata = { title: "Product review" };

export default function AdminProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <ProductContent {...props} />
    </Suspense>
  );
}

async function ProductContent({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const product = await getProductForAdmin(id);
  if (!product) notFound();

  const template = parseSpecTemplate(product.category.specTemplate);
  const values = parseSpecValues(product.specs);
  const templateKeys = new Set(template.map((f) => f.key));
  const specRows = [
    ...template.map((field) => ({ key: field.key, label: field.label, value: values[field.key], field, extra: false })),
    ...Object.entries(values)
      .filter(([key]) => !templateKeys.has(key))
      .map(([key, value]) => ({ key, label: key, value, field: undefined, extra: true })),
  ];
  const lowStock = product.stockQty <= product.lowStockThreshold;
  const categoryPath = product.category.parent
    ? `${product.category.parent.name} › ${product.category.name}`
    : product.category.name;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href="/admin/products">All products</BackLink>
        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-3">
              <span className="min-w-0 break-words">{product.name}</span>
              <StatusBadge status={product.status} />
              {product.isFeatured && (
                <Badge variant="secondary" className="bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300">
                  <Star className="fill-current" /> Featured
                </Badge>
              )}
            </span>
          }
          description={
            <>
              by{" "}
              <Link href={`/admin/vendors/${product.vendor.id}`} className="text-foreground font-medium hover:underline">
                {product.vendor.storeName}
              </Link>{" "}
              · {categoryPath} · updated {formatDateTime(product.updatedAt)}
            </>
          }
          actions={
            <>
              {product.status === "ACTIVE" && (
                <Button variant="outline" asChild>
                  <Link href={`/products/${product.slug}`} target="_blank">
                    <ExternalLink /> View on store
                  </Link>
                </Button>
              )}
              {(product.status === "ACTIVE" || product.isFeatured) && (
                <ActionButton
                  action={toggleFeaturedAction}
                  fields={{ id: product.id, featured: String(!product.isFeatured) }}
                  variant="outline"
                >
                  <Star className={cn(product.isFeatured && "fill-amber-400 text-amber-400")} />
                  {product.isFeatured ? "Unfeature" : "Feature"}
                </ActionButton>
              )}
              {(product.status === "PENDING_REVIEW" || product.status === "REJECTED") && (
                <ActionButton
                  action={approveProductAction}
                  fields={{ id: product.id }}
                  confirm={{
                    title: "Approve this product?",
                    description: "It goes live on the storefront immediately and the vendor is notified.",
                    confirmLabel: "Approve & publish",
                  }}
                >
                  <Check /> Approve
                </ActionButton>
              )}
              {product.status === "PENDING_REVIEW" && (
                <ReasonDialogButton
                  action={rejectProductAction}
                  fields={{ id: product.id }}
                  variant="destructive"
                  title="Reject product"
                  description="The vendor sees this reason and can fix and resubmit the listing."
                  confirmLabel="Reject product"
                  placeholder="e.g. Images are watermarked / specs are incomplete"
                >
                  <X /> Reject
                </ReasonDialogButton>
              )}
              {product.status === "ACTIVE" && (
                <ReasonDialogButton
                  action={rejectProductAction}
                  fields={{ id: product.id }}
                  variant="destructive"
                  title="Take down listing"
                  description="The product is removed from the storefront and marked as rejected. The vendor sees this reason."
                  confirmLabel="Take down"
                  placeholder="e.g. Listing violates the counterfeit goods policy"
                >
                  <EyeOff /> Take down
                </ReasonDialogButton>
              )}
            </>
          }
        />
      </div>

      {product.status === "REJECTED" && product.statusReason && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Rejected</AlertTitle>
          <AlertDescription>{product.statusReason}</AlertDescription>
        </Alert>
      )}
      {product.vendor.status !== "APPROVED" && (
        <Alert>
          <AlertTriangle />
          <AlertTitle>Vendor is {product.vendor.status.toLowerCase()}</AlertTitle>
          <AlertDescription>Products from this store are hidden from the storefront regardless of their status.</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <SectionCard title="Images" description={`${product.images.length} uploaded`}>
            {product.images.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {product.images.map((img, i) => (
                  <a key={img.id} href={img.url} target="_blank" rel="noreferrer" className="group relative block">
                    <ProductImage
                      src={img.url}
                      alt={img.alt ?? product.name}
                      sizes="(max-width: 640px) 50vw, 240px"
                      className="ring-foreground/10 ring-1 transition-opacity group-hover:opacity-90"
                      priority={i === 0}
                    />
                    {i === 0 && (
                      <span className="bg-background/90 absolute top-2 left-2 rounded-md px-1.5 py-0.5 text-xs font-medium">
                        Cover
                      </span>
                    )}
                  </a>
                ))}
              </div>
            ) : (
              <EmptyState icon={<ImageOff />} title="No images" description="Listings need at least one clear photo." />
            )}
          </SectionCard>

          <SectionCard title="Description">
            <div className="space-y-3 text-sm">
              {product.shortDescription && <p className="font-medium">{product.shortDescription}</p>}
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line">{product.description}</p>
            </div>
          </SectionCard>

          <SectionCard
            title="Specifications"
            description={template.length ? `Template from ${product.category.name}` : "This category has no spec template"}
          >
            {specRows.length ? (
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableBody>
                    {specRows.map((row) => (
                      <TableRow key={row.key}>
                        <TableCell className="bg-muted/40 text-muted-foreground w-1/3 pl-3 font-medium whitespace-normal">
                          {row.label}
                          {row.extra && <span className="ml-1 text-xs font-normal">(not in template)</span>}
                        </TableCell>
                        <TableCell className="pr-3 whitespace-normal">
                          {row.value ? (
                            formatSpecValue(row.field, row.value)
                          ) : (
                            <span className="text-muted-foreground">Not provided</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No specifications provided.</p>
            )}
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard title="Pricing & inventory">
            <div className="space-y-4">
              <Price priceKobo={product.priceKobo} compareAtKobo={product.compareAtKobo} size="lg" />
              <div className="space-y-2">
                <StatRow
                  label="Stock"
                  value={
                    <span className={cn(product.stockQty === 0 ? "text-rose-600 dark:text-rose-400" : lowStock && "text-amber-600 dark:text-amber-400")}>
                      {product.stockQty} {product.stockQty === 0 ? "(out of stock)" : lowStock ? "(low)" : ""}
                    </span>
                  }
                />
                <StatRow label="Low-stock alert at" value={product.lowStockThreshold} />
                {product.compareAtKobo && <StatRow label="Compare-at price" value={formatNaira(product.compareAtKobo)} />}
                <StatRow label="SKU" value={product.sku ? <span className="font-mono text-xs">{product.sku}</span> : "—"} />
                <StatRow label="Condition" value={titleCase(product.condition)} />
                <StatRow
                  label="Warranty"
                  value={product.warrantyMonths ? `${product.warrantyMonths} month${product.warrantyMonths === 1 ? "" : "s"}` : "None"}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Catalog">
            <DetailList
              className="sm:grid-cols-1"
              items={[
                { label: "Category", value: categoryPath },
                { label: "Brand", value: product.brand?.name },
                { label: "URL slug", value: <span className="font-mono text-xs break-all">{product.slug}</span> },
              ]}
            />
          </SectionCard>

          <SectionCard title="Vendor">
            <DetailList
              className="sm:grid-cols-1"
              items={[
                {
                  label: "Store",
                  value: (
                    <Link href={`/admin/vendors/${product.vendor.id}`} className="hover:underline">
                      {product.vendor.storeName}
                    </Link>
                  ),
                },
                { label: "Store status", value: <StatusBadge status={product.vendor.status} /> },
                { label: "Business email", value: product.vendor.businessEmail },
              ]}
            />
          </SectionCard>

          <SectionCard title="Performance">
            <div className="space-y-2">
              <StatRow label="Units sold" value={product.soldCount} />
              <StatRow label="Order lines" value={product._count.orderItems} />
              <StatRow label="Wishlisted" value={product._count.wishlist} />
              <StatRow
                label="Rating"
                value={
                  product.ratingCount ? (
                    <RatingStars value={product.ratingAvg} count={product.ratingCount} />
                  ) : (
                    <span className="text-muted-foreground">No reviews</span>
                  )
                }
              />
              <StatRow label="Created" value={formatDateTime(product.createdAt)} />
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
