import { BadgeCheck, MapPin, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Price, RatingStars, StoreAvatar } from "@/components/shared/misc";
import { ProductGrid } from "@/components/storefront/product-card";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { PurchasePanel, WishlistButton } from "@/components/storefront/purchase-panel";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { getCurrentUser } from "@/lib/rbac";
import { formatSpecValue, parseSpecTemplate, parseSpecValues } from "@/server/domain/specs";
import { getProductBySlug, getProductReviews, getRelatedProducts } from "@/server/services/catalog.service";
import { getSettings } from "@/server/services/settings.service";
import { isWishlisted } from "@/server/services/wishlist.service";

export default function ProductPage(props: PageProps<"/products/[slug]">) {
  return (
    <div className="container-page py-8">
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
            <Skeleton className="aspect-square rounded-lg" />
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-32" />
            </div>
          </div>
        }
      >
        <ProductContent {...props} />
      </Suspense>
    </div>
  );
}

async function ProductContent({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [user, settings, reviews, related] = await Promise.all([
    getCurrentUser(),
    getSettings(),
    getProductReviews(product.id),
    getRelatedProducts(product),
  ]);
  const saved = user ? await isWishlisted(user.id, product.id) : false;
  const template = parseSpecTemplate(product.category.specTemplate);
  const specs = parseSpecValues(product.specs);
  const specRows = [
    ...template.filter((f) => specs[f.key]).map((f) => ({ label: f.label, value: formatSpecValue(f, specs[f.key]) })),
    ...Object.entries(specs)
      .filter(([k]) => !template.some((f) => f.key === k))
      .map(([k, v]) => ({ label: k, value: v })),
  ];
  const isOwnProduct = !!user && user.id === product.vendor.userId;

  return (
    <div className="space-y-12">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          {product.category.parent && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href={`/category/${product.category.parent.slug}`}>{product.category.parent.name}</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={`/category/${product.category.slug}`}>{product.category.name}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="line-clamp-1">{product.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
        <ProductGallery images={product.images} name={product.name} productId={product.id} />

        <div className="space-y-5">
          <div className="space-y-2">
            {product.brand && (
              <Link href={`/products?brand=${product.brand.slug}`} className="text-primary text-sm font-medium hover:underline">
                {product.brand.name}
              </Link>
            )}
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{product.name}</h1>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {product.ratingCount > 0 ? (
                <a href="#reviews" className="flex items-center gap-1.5">
                  <RatingStars value={product.ratingAvg} />
                  <span className="text-muted-foreground">
                    {product.ratingAvg.toFixed(1)} · {product.ratingCount} reviews
                  </span>
                </a>
              ) : (
                <span className="text-muted-foreground">No reviews yet</span>
              )}
              {product.soldCount > 0 && <span className="text-muted-foreground">· {product.soldCount} sold</span>}
            </div>
          </div>

          <Price priceKobo={product.priceKobo} compareAtKobo={product.compareAtKobo} size="lg" />

          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">
              {product.condition === "NEW" ? "Brand new" : product.condition === "REFURBISHED" ? "Refurbished" : "Used"}
            </Badge>
            {product.warrantyMonths > 0 && (
              <Badge variant="secondary">
                <ShieldCheck /> {product.warrantyMonths}-month warranty
              </Badge>
            )}
            <Badge variant="secondary" className={product.stockQty > 0 ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" : "bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300"}>
              {product.stockQty > 0 ? "In stock" : "Out of stock"}
            </Badge>
          </div>

          {product.shortDescription && <p className="text-muted-foreground">{product.shortDescription}</p>}

          <PurchasePanel
            productId={product.id}
            slug={product.slug}
            stockQty={product.stockQty}
            disabledReason={
              user?.role === "admin"
                ? "Administrators cannot place orders."
                : isOwnProduct
                  ? "This is your own product."
                  : undefined
            }
          />
          {user && <WishlistButton productId={product.id} slug={product.slug} saved={saved} />}

          <div className="space-y-3 rounded-lg border p-4 text-sm">
            <div className="flex items-start gap-3">
              <Truck className="text-muted-foreground mt-0.5 size-4 shrink-0" />
              <p>
                Delivery fee {formatNaira(settings.shippingFeeKobo)} per seller
                {settings.freeShippingMinKobo ? ` · free on orders over ${formatNaira(settings.freeShippingMinKobo)} from this seller` : ""}.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <BadgeCheck className="text-muted-foreground mt-0.5 size-4 shrink-0" />
              <p>Buyer protection: the seller is paid only after you receive your order.</p>
            </div>
          </div>

          <Link href={`/stores/${product.vendor.slug}`} className="hover:bg-muted/50 flex items-center gap-3 rounded-lg border p-4 transition-colors">
            <StoreAvatar name={product.vendor.storeName} logoUrl={product.vendor.logoUrl} />
            <div className="flex-1">
              <p className="text-muted-foreground text-xs">Sold by</p>
              <p className="font-medium">{product.vendor.storeName}</p>
              <p className="text-muted-foreground flex items-center gap-1 text-xs">
                <MapPin className="size-3" /> {product.vendor.city}, {product.vendor.state} · Selling since {formatDate(product.vendor.createdAt)}
              </p>
            </div>
            <span className="text-primary text-sm whitespace-nowrap">Visit store</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <h2 className="text-xl font-semibold">Description</h2>
          <div className="text-muted-foreground space-y-3 leading-relaxed whitespace-pre-line">{product.description}</div>
        </section>
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Specifications</h2>
          {specRows.length ? (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableBody>
                  {specRows.map((row) => (
                    <TableRow key={row.label}>
                      <TableCell className="text-muted-foreground bg-muted/40 w-2/5">{row.label}</TableCell>
                      <TableCell className="font-medium whitespace-normal">{row.value}</TableCell>
                    </TableRow>
                  ))}
                  {product.sku && (
                    <TableRow>
                      <TableCell className="text-muted-foreground bg-muted/40">SKU</TableCell>
                      <TableCell>{product.sku}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No specifications provided.</p>
          )}
        </section>
      </div>

      <Separator />

      <section id="reviews" className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">Customer reviews</h2>
          <div className="flex items-center gap-3">
            <span className="text-4xl font-semibold">{product.ratingCount ? product.ratingAvg.toFixed(1) : "—"}</span>
            <div>
              <RatingStars value={product.ratingAvg} size="md" />
              <p className="text-muted-foreground text-sm">{product.ratingCount} verified reviews</p>
            </div>
          </div>
          <div className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((r) => (
              <div key={r} className="flex items-center gap-2 text-sm">
                <span className="w-6">{r}★</span>
                <Progress value={product.ratingCount ? (reviews.distribution[r] / product.ratingCount) * 100 : 0} className="h-2" />
                <span className="text-muted-foreground w-6 text-right">{reviews.distribution[r]}</span>
              </div>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">Only customers who received this item can leave a review.</p>
        </div>
        <div className="space-y-5 lg:col-span-2">
          {reviews.reviews.length === 0 ? (
            <p className="text-muted-foreground text-sm">No reviews yet.</p>
          ) : (
            reviews.reviews.map((r) => (
              <article key={r.id} className="space-y-1.5 border-b pb-5 last:border-0">
                <div className="flex items-center gap-2">
                  <RatingStars value={r.rating} />
                  {r.title && <p className="font-medium">{r.title}</p>}
                </div>
                <p className="text-sm leading-relaxed">{r.comment}</p>
                <p className="text-muted-foreground text-xs">
                  {r.user.name} · {formatDate(r.createdAt)} · <span className="text-emerald-700 dark:text-emerald-400">Verified purchase</span>
                </p>
                {r.vendorReply && (
                  <div className="bg-muted/60 mt-2 rounded-lg p-3 text-sm">
                    <p className="mb-1 text-xs font-medium">Response from {product.vendor.storeName}</p>
                    {r.vendorReply}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">You may also like</h2>
          <ProductGrid products={related.slice(0, 4)} />
        </section>
      )}
    </div>
  );
}
