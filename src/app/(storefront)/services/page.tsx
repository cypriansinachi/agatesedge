import { HardHat, Search } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/misc";
import { NativeSelect } from "@/components/shared/form-field";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { ServiceGrid, ServiceGridSkeleton } from "@/components/services/service-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pluralize } from "@/lib/format";
import { getServiceCategory, SERVICE_CATEGORIES, serviceCategoryImage } from "@/lib/service-categories";
import { tableHref } from "@/lib/table";
import { cn } from "@/lib/utils";
import { NIGERIAN_STATES } from "@/lib/validators/common";
import { listPublicServices, serviceCategoryCounts } from "@/server/services/service-listing.service";

export const metadata: Metadata = {
  title: "Hire an engineer",
  description: "Electricians, solar installers, CCTV and network technicians from approved providers across Nigeria.",
};

const PAGE_SIZE = 12;

export default function ServicesPage(props: PageProps<"/services">) {
  return (
    <div className="container-page space-y-8 py-8">
      <header className="grid gap-6 border-b pb-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-end">
        <div className="max-w-2xl space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Hire an engineer</h1>
          <p className="text-muted-foreground">
            Electricians, solar installers, CCTV and network technicians from approved providers. Describe the job, compare the quote, and pay
            the engineer directly when the work is done.
          </p>
        </div>
        <ol className="text-muted-foreground grid grid-cols-3 gap-3 text-sm">
          {["Send a request", "Get a quote", "Book the job"].map((step, i) => (
            <li key={step} className="border-l-2 pl-3">
              <span className="text-foreground block font-mono text-xs">0{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </header>
      <Suspense fallback={<ServiceGridSkeleton />}>
        <ServicesContent {...props} />
      </Suspense>
    </div>
  );
}

async function ServicesContent({ searchParams }: PageProps<"/services">) {
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const category = getServiceCategory(str(sp.category) ?? "")?.slug;
  const state = NIGERIAN_STATES.find((s) => s === str(sp.state));
  const q = str(sp.q)?.slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ rows, total }, counts] = await Promise.all([
    listPublicServices({ category, state, q, page, pageSize: PAGE_SIZE }),
    serviceCategoryCounts(),
  ]);
  const filtered = !!(category || state || q);
  const selected = category ? getServiceCategory(category) : undefined;

  return (
    <div className="space-y-8">
      {!filtered && page === 1 && (
        <section aria-label="Service categories" className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
          {SERVICE_CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/services?category=${c.slug}`} className="group space-y-2">
              <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-md border">
                <Image src={serviceCategoryImage(c.slug)} alt="" fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
              </div>
              <div>
                <p className="text-sm font-medium underline-offset-2 group-hover:underline">{c.name}</p>
                <p className="text-muted-foreground text-xs">{pluralize(counts[c.slug] ?? 0, "provider service", "provider services")}</p>
              </div>
            </Link>
          ))}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          <Link
            href={tableHref("/services", sp, { category: null, page: null })}
            className={cn("rounded-md border px-3 py-1.5 text-sm", !category ? "bg-foreground text-background border-foreground" : "hover:bg-muted")}
          >
            All services
          </Link>
          {SERVICE_CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={tableHref("/services", sp, { category: c.slug, page: null })}
              className={cn(
                "rounded-md border px-3 py-1.5 text-sm",
                category === c.slug ? "bg-foreground text-background border-foreground" : "hover:bg-muted",
              )}
            >
              {c.short} <span className="opacity-60">{counts[c.slug] ?? 0}</span>
            </Link>
          ))}
        </div>

        <form action="/services" className="flex flex-col gap-2 sm:flex-row" role="search">
          {category && <input type="hidden" name="category" value={category} />}
          <div className="relative flex-1">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input name="q" defaultValue={q} placeholder="Search services or providers" className="pl-9" aria-label="Search services" />
          </div>
          <NativeSelect name="state" defaultValue={state ?? ""} aria-label="State" className="sm:w-48">
            <option value="">All states</option>
            {NIGERIAN_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>

        <div className="flex items-baseline justify-between gap-4 border-b pb-2">
          <h2 className="text-lg font-semibold">{selected ? selected.name : "All services"}</h2>
          <p className="text-muted-foreground text-sm">
            {pluralize(total, "service")}
            {state ? ` covering ${state}` : ""}
          </p>
        </div>
        {selected && <p className="text-muted-foreground -mt-2 text-sm">{selected.description}</p>}

        {rows.length === 0 ? (
          <EmptyState
            icon={<HardHat />}
            title="No matching services yet"
            description={state ? `No provider covers ${state} for this yet. Try another state or category.` : "Try another category or search."}
            action={
              <Button variant="outline" asChild>
                <Link href="/services">Show all services</Link>
              </Button>
            }
          />
        ) : (
          <ServiceGrid services={rows} />
        )}
        <PaginationLinks page={page} pageSize={PAGE_SIZE} total={total} basePath="/services" searchParams={sp} />
      </section>
    </div>
  );
}
