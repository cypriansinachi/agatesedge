import { CalendarDays, MapPin, Package, Store } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RatingStars } from "@/components/shared/misc";
import { CatalogView } from "@/components/storefront/catalog-view";
import { ProductGridSkeleton } from "@/components/storefront/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { getStorefront } from "@/server/services/catalog.service";

export default function StorePage(props: PageProps<"/stores/[slug]">) {
  return (
    <div className="container-page space-y-8 py-8">
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-36 rounded-2xl" />
            <ProductGridSkeleton count={8} />
          </div>
        }
      >
        <StoreContent {...props} />
      </Suspense>
    </div>
  );
}

async function StoreContent({ params, searchParams }: PageProps<"/stores/[slug]">) {
  const { slug } = await params;
  const [store, sp] = await Promise.all([getStorefront(slug), searchParams]);
  if (!store) notFound();

  return (
    <div className="space-y-8">
      <div className="from-primary/15 to-primary/5 flex flex-col gap-5 rounded-2xl bg-gradient-to-r p-6 sm:flex-row sm:items-center">
        <span className="bg-background text-primary grid size-16 place-items-center rounded-2xl border shadow-sm">
          <Store className="size-8" />
        </span>
        <div className="flex-1 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{store.storeName}</h1>
          {store.description && <p className="text-muted-foreground max-w-2xl text-sm">{store.description}</p>}
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm">
            <span className="flex items-center gap-1">
              <MapPin className="size-4" /> {store.city}, {store.state}
            </span>
            <span className="flex items-center gap-1">
              <Package className="size-4" /> {store.productCount} products
            </span>
            <span className="flex items-center gap-1">
              <CalendarDays className="size-4" /> Since {formatDate(store.createdAt)}
            </span>
            {store.ratingCount > 0 && (
              <span className="flex items-center gap-1">
                <RatingStars value={store.ratingAvg} /> {store.ratingAvg.toFixed(1)} ({store.ratingCount})
              </span>
            )}
          </div>
        </div>
      </div>
      <CatalogView searchParams={sp} basePath={`/stores/${slug}`} vendorId={store.id} />
    </div>
  );
}
