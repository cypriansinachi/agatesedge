import { BadgeCheck, CalendarDays, Clock, GraduationCap, MapPin, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RatingStars, StoreAvatar } from "@/components/shared/misc";
import { ServiceCard } from "@/components/services/service-card";
import { ServiceRequestForm } from "@/components/services/request-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, pluralize } from "@/lib/format";
import { getCurrentUser } from "@/lib/rbac";
import { getServiceCategory, PRICE_TYPE_LABEL, serviceCategoryImage, servicePriceLabel } from "@/lib/service-categories";
import { listAddresses } from "@/server/services/address.service";
import { getPublicService } from "@/server/services/service-listing.service";

export const metadata: Metadata = { title: "Service" };

export default function ServicePage(props: PageProps<"/services/[slug]">) {
  return (
    <div className="container-page py-8">
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="aspect-[16/7] rounded-lg" />
              <Skeleton className="h-40" />
            </div>
            <Skeleton className="h-[30rem] rounded-lg" />
          </div>
        }
      >
        <ServiceContent {...props} />
      </Suspense>
    </div>
  );
}

async function ServiceContent({ params }: PageProps<"/services/[slug]">) {
  const { slug } = await params;
  const service = await getPublicService(slug);
  if (!service) notFound();
  const user = await getCurrentUser();
  const category = getServiceCategory(service.category);
  const provider = service.vendor;
  const isOwn = !!user && user.id === provider.userId;
  const addresses = user && !isOwn ? await listAddresses(user.id) : [];
  const address = addresses.find((a) => a.isDefault) ?? addresses[0];

  return (
    <div className="space-y-12">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/services">Services</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={`/services?category=${service.category}`}>{category?.short ?? "Other"}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="line-clamp-1">{service.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-8">
          <div className="space-y-3">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{service.title}</h1>
            <p className="text-muted-foreground">{service.summary}</p>
            <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {service.ratingCount > 0 ? (
                <a href="#reviews" className="flex items-center gap-1.5">
                  <RatingStars value={service.ratingAvg} /> {service.ratingAvg.toFixed(1)} · {pluralize(service.ratingCount, "review")}
                </a>
              ) : (
                <span>No reviews yet</span>
              )}
              <span>{pluralize(service.jobsCompleted, "job")} completed</span>
            </div>
            {!isOwn && (
              <Button asChild className="w-full sm:w-auto lg:hidden">
                <a href="#request">Request this service</a>
              </Button>
            )}
          </div>

          <div className="bg-muted relative aspect-[16/7] overflow-hidden rounded-lg">
            <Image src={serviceCategoryImage(service.category)} alt="" fill priority sizes="(max-width: 1024px) 100vw, 60vw" className="object-cover" />
          </div>

          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
            <div className="bg-card p-4">
              <dt className="text-muted-foreground text-xs">{PRICE_TYPE_LABEL[service.priceType]}</dt>
              <dd className="mt-1 font-semibold">{servicePriceLabel(service)}</dd>
            </div>
            <div className="bg-card p-4">
              <dt className="text-muted-foreground flex items-center gap-1 text-xs">
                <Clock className="size-3.5" /> Typical duration
              </dt>
              <dd className="mt-1 font-medium">{service.duration ?? "Agreed in the quote"}</dd>
            </div>
            <div className="bg-card p-4">
              <dt className="text-muted-foreground flex items-center gap-1 text-xs">
                <MapPin className="size-3.5" /> Covers
              </dt>
              <dd className="mt-1 font-medium">{service.areas.join(", ")}</dd>
            </div>
          </dl>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">About this service</h2>
            <div className="text-muted-foreground max-w-prose space-y-3 text-sm leading-relaxed whitespace-pre-line">{service.description}</div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">How it works</h2>
            <ol className="text-muted-foreground max-w-prose space-y-2 text-sm">
              <li>
                <span className="text-foreground font-medium">1. Send a request.</span> Describe the job and where it is. {provider.storeName} gets
                your details straight away.
              </li>
              <li>
                <span className="text-foreground font-medium">2. Get a quote.</span> They reply with a price and a proposed date. Ask questions in
                the message thread on your request.
              </li>
              <li>
                <span className="text-foreground font-medium">3. Book and pay on completion.</span> Accept the quote to see their phone number.
                You pay the engineer directly once the work is done, then leave a review.
              </li>
            </ol>
          </section>

          <section id="reviews" className="scroll-mt-24 space-y-4">
            <h2 className="text-lg font-semibold">Reviews</h2>
            {service.reviews.length === 0 ? (
              <p className="text-muted-foreground text-sm">No reviews yet. Customers can review a job once it is completed.</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {service.reviews.map((r) => (
                  <li key={r.id} className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <RatingStars value={r.rating} />
                      <span className="text-muted-foreground text-xs">{formatDate(r.createdAt)}</span>
                    </div>
                    <p className="text-sm">{r.comment}</p>
                    <p className="text-muted-foreground text-xs">{r.user.name}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-36">
          <Card id="request" className="scroll-mt-24">
            <CardHeader>
              <CardTitle className="text-base">{isOwn ? "This is your service" : `Request ${provider.storeName}`}</CardTitle>
            </CardHeader>
            <CardContent>
              {isOwn ? (
                <Button variant="outline" asChild className="w-full">
                  <Link href={`/vendor/services/${service.id}`}>Edit in Vendor Center</Link>
                </Button>
              ) : user ? (
                <ServiceRequestForm
                  serviceId={service.id}
                  slug={service.slug}
                  areas={service.areas}
                  defaults={{ address: address?.line1, city: address?.city, state: address?.state, phone: address?.phone }}
                />
              ) : (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">Sign in to send a request. You&apos;ll be able to follow the quote and message the engineer.</p>
                  <Button asChild className="w-full">
                    <Link href={`/sign-in?next=${encodeURIComponent(`/services/${service.slug}`)}`}>Sign in to request</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href={`/sign-up?next=${encodeURIComponent(`/services/${service.slug}`)}`}>Create an account</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <StoreAvatar name={provider.storeName} logoUrl={provider.logoUrl} className="size-12 text-base" />
                <div className="min-w-0">
                  <Link href={`/stores/${provider.slug}`} className="flex items-center gap-1 font-medium hover:underline">
                    {provider.storeName} <BadgeCheck className="text-primary size-4 shrink-0" aria-label="Approved provider" />
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {provider.city}, {provider.state}
                  </p>
                </div>
              </div>
              <ul className="text-muted-foreground space-y-2 text-sm">
                {provider.yearsExperience != null && (
                  <li className="flex items-center gap-2">
                    <Wrench className="size-4 shrink-0" /> {pluralize(provider.yearsExperience, "year")} of experience
                  </li>
                )}
                {provider.qualifications && (
                  <li className="flex items-start gap-2">
                    <GraduationCap className="mt-0.5 size-4 shrink-0" /> {provider.qualifications}
                  </li>
                )}
                <li className="flex items-center gap-2">
                  <BadgeCheck className="size-4 shrink-0" />
                  {pluralize(service.providerStats.jobsCompleted, "job")} completed on Agatesedge
                  {service.providerStats.ratingCount > 0 ? ` · ${service.providerStats.ratingAvg.toFixed(1)}/5` : ""}
                </li>
                <li className="flex items-center gap-2">
                  <CalendarDays className="size-4 shrink-0" /> On Agatesedge since {formatDate(provider.createdAt)}
                </li>
              </ul>
              {provider.description && <p className="text-muted-foreground line-clamp-4 border-t pt-3 text-sm">{provider.description}</p>}
            </CardContent>
          </Card>
        </aside>
      </div>

      {service.otherServices.length > 0 && (
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-lg font-semibold">More from {provider.storeName}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {service.otherServices.map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
