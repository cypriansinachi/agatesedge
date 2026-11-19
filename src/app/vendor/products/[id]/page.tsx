import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton } from "@/components/shared/action-button";
import { StatusBadge } from "@/components/shared/misc";
import { ProductForm } from "@/components/vendor/product-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { koboToNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { archiveProductAction, deleteProductAction, updateProductAction } from "@/server/actions/vendor";
import { parseSpecValues } from "@/server/domain/specs";
import { getProductFormOptions } from "@/server/queries/vendor-form-data";
import { getVendorProduct } from "@/server/services/product.service";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage(props: PageProps<"/vendor/products/[id]">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <EditProduct {...props} />
    </Suspense>
  );
}

async function EditProduct({ params, searchParams }: PageProps<"/vendor/products/[id]">) {
  const { vendor } = await requireVendor();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [product, { categories, brands }] = await Promise.all([getVendorProduct(vendor.id, id), getProductFormOptions()]);
  if (!product) notFound();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/vendor/products" className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> All products
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
            <StatusBadge status={product.status} label={product.status === "PENDING_REVIEW" ? "In review" : product.status === "ACTIVE" ? "Live" : undefined} />
          </div>
          <div className="flex gap-2">
            {product.status === "ACTIVE" && (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/products/${product.slug}`} target="_blank">
                  <ExternalLink /> View in store
                </Link>
              </Button>
            )}
            {product.status !== "ARCHIVED" && (
              <ActionButton
                action={archiveProductAction}
                fields={{ productId: product.id }}
                variant="outline"
                size="sm"
                confirm={{ title: "Archive this product?", description: "It will be hidden from the store. You can resubmit it later.", confirmLabel: "Archive" }}
              >
                Archive
              </ActionButton>
            )}
            {product.soldCount === 0 && (
              <ActionButton
                action={deleteProductAction}
                fields={{ productId: product.id }}
                variant="destructive"
                size="sm"
                confirm={{ title: "Delete this product permanently?", description: "This cannot be undone.", confirmLabel: "Delete" }}
              >
                Delete
              </ActionButton>
            )}
          </div>
        </div>
      </div>

      {sp.created && (
        <Alert>
          <AlertTitle>Product saved</AlertTitle>
          <AlertDescription>
            {product.status === "PENDING_REVIEW"
              ? "It has been submitted for review. You'll be notified once an administrator approves it."
              : product.status === "ACTIVE"
                ? "It is live in the store."
                : "Saved as a draft."}
          </AlertDescription>
        </Alert>
      )}
      {product.status === "REJECTED" && product.statusReason && (
        <Alert variant="destructive">
          <AlertTitle>Rejected by an administrator</AlertTitle>
          <AlertDescription>{product.statusReason}. Update the product and resubmit it for review.</AlertDescription>
        </Alert>
      )}

      <ProductForm
        action={updateProductAction}
        categories={categories}
        brands={brands}
        defaults={{
          id: product.id,
          name: product.name,
          categoryId: product.categoryId,
          brandId: product.brandId,
          shortDescription: product.shortDescription,
          description: product.description,
          priceNaira: koboToNaira(product.priceKobo),
          compareAtNaira: product.compareAtKobo ? koboToNaira(product.compareAtKobo) : null,
          stockQty: product.stockQty,
          lowStockThreshold: product.lowStockThreshold,
          sku: product.sku,
          condition: product.condition,
          warrantyMonths: product.warrantyMonths,
          specs: parseSpecValues(product.specs),
          status: product.status,
          images: product.images.map((i) => ({ id: i.id, url: i.url })),
        }}
      />
    </div>
  );
}
