import { CalendarDays, GraduationCap, MapPin, Package, Wrench } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RatingStars, StoreAvatar } from "@/components/shared/misc";
import { CatalogView } from "@/components/storefront/catalog-view";
import { ProductGridSkeleton } from "@/components/storefront/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ServiceGrid } from "@/components/services/service-card";
import { formatDate, pluralize } from "@/lib/format";
import { getStorefront } from "@/server/services/catalog.service";
import { listProviderServices } from "@/server/services/service-listing.service";

export default function StorePage(props: PageProps<"/stores/[slug]">) {
  return (
    <div className="container-page space-y-8 py-8">
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-32 rounded-lg" />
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
  const services = await listProviderServices(store.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b pb-6 sm:flex-row sm:items-center">
        <StoreAvatar name={store.storeName} logoUrl={store.logoUrl} className="size-16 text-xl" />
        <div className="flex-1 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{store.storeName}</h1>
          {store.description && <p className="text-muted-foreground max-w-2xl text-sm">{store.description}</p>}
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm">
            <span className="flex items-center gap-1">
              <MapPin className="size-4" /> {store.city}, {store.state}
            </span>
            {(store.productCount > 0 || services.length === 0) && (
              <span className="flex items-center gap-1">
                <Package className="size-4" /> {pluralize(store.productCount, "product")}
              </span>
            )}
            {services.length > 0 && (
              <span className="flex items-center gap-1">
                <Wrench className="size-4" /> {pluralize(services.length, "service")}
                {store.yearsExperience != null ? ` · ${pluralize(store.yearsExperience, "year")} experience` : ""}
              </span>
            )}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-4" /> Since {formatDate(store.createdAt)}
            </span>
            {store.ratingCount > 0 && (
              <span className="flex items-center gap-1">
                <RatingStars value={store.ratingAvg} /> {store.ratingAvg.toFixed(1)} ({store.ratingCount})
              </span>
            )}
          </div>
          {store.qualifications && (
            <p className="text-muted-foreground flex items-center gap-1 pt-1 text-sm">
              <GraduationCap className="size-4 shrink-0" /> {store.qualifications}
            </p>
          )}
        </div>
      </div>
      {services.length > 0 && (
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">Services</h2>
          <ServiceGrid services={services} showProvider={false} />
        </section>
      )}
      {(store.productCount > 0 || services.length === 0) && (
        <section className="space-y-4">
          {services.length > 0 && <h2 className="border-b pb-2 text-lg font-semibold">Products</h2>}
          <CatalogView searchParams={sp} basePath={`/stores/${slug}`} vendorId={store.id} />
        </section>
      )}
    </div>
  );
}
