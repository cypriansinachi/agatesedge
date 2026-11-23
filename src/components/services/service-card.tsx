import { BadgeCheck, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { RatingStars, StoreAvatar } from "@/components/shared/misc";
import { Skeleton } from "@/components/ui/skeleton";
import { pluralize } from "@/lib/format";
import { getServiceCategory, serviceCategoryImage, servicePriceLabel } from "@/lib/service-categories";
import type { PublicServiceCard } from "@/server/services/service-listing.service";

export function ServiceCard({ service, showProvider = true }: { service: PublicServiceCard; showProvider?: boolean }) {
  const category = getServiceCategory(service.category);
  return (
    <Link
      href={`/services/${service.slug}`}
      className="group bg-card hover:border-foreground/25 flex flex-col overflow-hidden rounded-lg border transition-colors"
    >
      <div className="bg-muted relative aspect-[16/9]">
        <Image
          src={serviceCategoryImage(service.category)}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover"
        />
        <span className="bg-background/90 absolute top-2 left-2 rounded px-2 py-0.5 text-xs font-medium">{category?.short}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1">
          <h3 className="line-clamp-2 leading-snug font-medium underline-offset-2 group-hover:underline">{service.title}</h3>
          <p className="text-muted-foreground line-clamp-2 text-sm">{service.summary}</p>
        </div>
        <div className="mt-auto space-y-3">
          {showProvider && (
            <div className="flex items-center gap-2">
              <StoreAvatar name={service.vendor.storeName} logoUrl={service.vendor.logoUrl} className="size-8 text-xs" />
              <div className="min-w-0 text-sm">
                <p className="flex items-center gap-1 truncate font-medium">
                  {service.vendor.storeName}
                  <BadgeCheck className="text-primary size-3.5 shrink-0" aria-label="Approved provider" />
                </p>
                <p className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                  <MapPin className="size-3" /> {service.vendor.city}, {service.vendor.state}
                  {service.vendor.yearsExperience ? ` · ${pluralize(service.vendor.yearsExperience, "year")} experience` : ""}
                </p>
              </div>
            </div>
          )}
          <div className="space-y-1 border-t pt-3">
            <p className="font-semibold">{servicePriceLabel(service)}</p>
            <p className="text-muted-foreground flex items-center gap-1.5 text-xs whitespace-nowrap">
              {service.ratingCount > 0 ? (
                <>
                  <RatingStars value={service.ratingAvg} /> {service.ratingAvg.toFixed(1)} · {pluralize(service.jobsCompleted, "job")} done
                </>
              ) : service.jobsCompleted > 0 ? (
                `${pluralize(service.jobsCompleted, "job")} done`
              ) : (
                "New on Agatesedge"
              )}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function ServiceGrid({ services, showProvider = true }: { services: PublicServiceCard[]; showProvider?: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {services.map((s) => (
        <ServiceCard key={s.id} service={s} showProvider={showProvider} />
      ))}
    </div>
  );
}

export function ServiceGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-80 rounded-lg" />
      ))}
    </div>
  );
}
