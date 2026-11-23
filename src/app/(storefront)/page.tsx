import { ChevronRight, CreditCard, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ServiceGrid } from "@/components/services/service-card";
import { CategoryIcon } from "@/components/storefront/category-icon";
import { ProductGrid, ProductGridSkeleton } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_IMAGES, HOME_IMAGES } from "@/lib/site-images";
import { getCachedCategoryTree, getCachedHomeRails } from "@/server/queries/cached";
import { listFeaturedServices } from "@/server/services/service-listing.service";

export default function HomePage() {
  return (
    <>
      <section className="container-page grid grid-cols-1 gap-4 pt-5 lg:grid-cols-[15rem_minmax(0,1fr)_18rem]">
        <Suspense fallback={<Skeleton className="hidden h-full min-h-80 lg:block" />}>
          <CategoryMenu />
        </Suspense>
        <MainBanner />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1 lg:grid-rows-2">
          <PromoCard
            href="/category/power-energy"
            image={HOME_IMAGES.solar}
            title="Solar and inverters"
            note="Panels, batteries, inverters and charge controllers"
          />
          <PromoCard
            href="/category/computer-networking"
            image={HOME_IMAGES.networking}
            title="Networking"
            note="Routers, switches, Cat6 cabling and racks"
          />
        </div>
      </section>

      <ServiceStrip />

      <section className="container-page py-8">
        <SectionHeading title="Shop by category" href="/products" linkText="All products" />
        <Suspense
          fallback={
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/3]" />
              ))}
            </div>
          }
        >
          <CategoryTiles />
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <HomeServices />
      </Suspense>

      <Suspense
        fallback={
          <section className="container-page space-y-4 py-6">
            <Skeleton className="h-6 w-48" />
            <ProductGridSkeleton count={8} />
          </section>
        }
      >
        <HomeRails />
      </Suspense>

      <SellBanner />
    </>
  );
}

function SectionHeading({ title, href, linkText = "View all" }: { title: string; href: string; linkText?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4 border-b pb-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Link href={href} className="text-primary inline-flex items-center text-sm font-medium hover:underline">
        {linkText}
        <ChevronRight className="size-4" />
      </Link>
    </div>
  );
}

async function CategoryMenu() {
  await connection();
  const categories = await getCachedCategoryTree();
  return (
    <nav aria-label="Categories" className="bg-card hidden rounded-lg border py-2 lg:block">
      <p className="text-muted-foreground px-4 pt-1 pb-2 text-xs font-medium">Categories</p>
      <ul>
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              href={`/category/${c.slug}`}
              className="hover:bg-muted group flex items-center gap-2.5 px-4 py-[0.4rem] text-sm transition-colors"
            >
              <CategoryIcon name={c.icon} className="text-muted-foreground size-4 shrink-0" />
              <span className="flex-1 truncate">{c.name}</span>
              <ChevronRight className="text-muted-foreground size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function MainBanner() {
  return (
    <div className="bg-brand-blue-deep relative isolate min-h-[22rem] overflow-hidden rounded-lg text-white">
      {/* photo on the right, fading into the brand blue behind the text */}
      <div className="absolute inset-y-0 right-0 -z-20 w-full sm:w-[58%]">
        <Image
          src={HOME_IMAGES.hero}
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 100vw, 40vw"
          className="object-cover object-[75%_50%]"
        />
      </div>
      <div
        aria-hidden
        className="bg-brand-blue-deep/85 absolute inset-0 -z-10 sm:bg-transparent sm:bg-[linear-gradient(90deg,var(--brand-blue-deep)_42%,color-mix(in_oklch,var(--brand-blue-deep)_55%,transparent)_60%,transparent_82%)]"
      />
      <div className="flex h-full max-w-[27rem] flex-col justify-center gap-5 p-7 sm:p-10">
        <p className="text-sm text-white/75">Agatesedge Electrical &amp; Construction Engineering</p>
        <h1 className="text-3xl leading-tight font-semibold text-balance sm:text-[2.15rem]">
          Electrical, networking and electronics supplies for homes, offices and sites
        </h1>
        <p className="text-base text-white/80">
          Buy from verified Nigerian sellers. Pay once for items from several sellers, then track each delivery to your door.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
          <Button size="lg" asChild className="text-brand-blue-deep h-11 bg-white px-6 hover:bg-white/90">
            <Link href="/products">Shop all products</Link>
          </Button>
          <Link href="/sell" className="text-sm font-medium text-white underline underline-offset-4 hover:text-white/80">
            Sell on Agatesedge
          </Link>
        </div>
      </div>
    </div>
  );
}

function PromoCard({ href, image, title, note }: { href: string; image: string; title: string; note: string }) {
  return (
    <Link href={href} className="group bg-muted relative isolate flex min-h-44 overflow-hidden rounded-lg text-white">
      <Image src={image} alt="" fill sizes="(max-width: 1024px) 50vw, 18rem" className="-z-20 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
      <div className="mt-auto p-4">
        <p className="font-semibold">{title}</p>
        <p className="hidden text-sm text-white/80 sm:block">{note}</p>
        <p className="mt-1 inline-flex items-center text-sm font-medium underline-offset-4 group-hover:underline">
          Shop now <ChevronRight className="size-4" />
        </p>
      </div>
    </Link>
  );
}

function ServiceStrip() {
  const items = [
    { icon: CreditCard, title: "Card, transfer or USSD", body: "Payments processed by Flutterwave" },
    { icon: Truck, title: "Delivery across Nigeria", body: "Each seller ships and gives you tracking" },
    { icon: ShieldCheck, title: "Approved sellers only", body: "Every store is checked before it can sell" },
    { icon: PackageCheck, title: "Paid after delivery", body: "Sellers receive your money once it arrives" },
  ];
  return (
    <section className="container-page pt-5">
      {/* 1px gaps over a border-coloured background draw the dividers at every breakpoint */}
      <ul className="bg-border grid grid-cols-1 gap-px overflow-hidden rounded-lg border sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, body }) => (
          <li key={title} className="bg-card flex items-center gap-3 px-4 py-3">
            <Icon className="text-muted-foreground size-5 shrink-0 stroke-[1.5]" />
            <div className="min-w-0">
              <p className="text-sm font-medium">{title}</p>
              <p className="text-muted-foreground truncate text-xs">{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function CategoryTiles() {
  await connection();
  const categories = await getCachedCategoryTree();
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
      {categories.map((c) => {
        const image = CATEGORY_IMAGES[c.slug];
        return (
          <Link key={c.id} href={`/category/${c.slug}`} className="group space-y-2">
            <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-md border">
              {image ? (
                <Image src={image} alt="" fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw" className="object-cover" />
              ) : (
                <div className="text-muted-foreground grid h-full place-items-center">
                  <CategoryIcon name={c.icon} className="size-8 stroke-[1.5]" />
                </div>
              )}
            </div>
            <div>
              <p className="text-sm font-medium underline-offset-2 group-hover:underline">{c.name}</p>
              {c.children.length > 0 && (
                <p className="text-muted-foreground line-clamp-1 text-xs">{c.children.map((s) => s.name).join(", ")}</p>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}

/** Featured services from approved engineers; hidden until at least one service is live. */
async function HomeServices() {
  await connection();
  const services = await listFeaturedServices(4);
  if (services.length === 0) return null;
  return (
    <section className="container-page py-6">
      <SectionHeading title="Hire an engineer" href="/services" linkText="All services" />
      <p className="text-muted-foreground -mt-1 mb-4 text-sm">
        Electricians, solar installers and technicians from approved providers. Send a request, get a quote, pay when the job is done.
      </p>
      <ServiceGrid services={services} />
    </section>
  );
}

async function HomeRails() {
  await connection();
  const rails = await getCachedHomeRails();
  const sections = [
    { title: "Featured products", href: "/products?sort=relevance", items: rails.featured },
    { title: "Price drops", href: "/products?sort=price_asc", items: rails.deals },
    { title: "Best sellers", href: "/products?sort=popular", items: rails.bestSellers },
    { title: "New in stock", href: "/products?sort=newest", items: rails.newest },
  ];
  // A product can appear in several rails; only its first card gets the image morph.
  const seen = new Set<string>();
  const rendered = sections
    .filter((s) => s.items.length > 0)
    .map((s) => {
      const items = s.items.slice(0, 8);
      const noMorphIds = new Set(items.filter((p) => seen.has(p.id)).map((p) => p.id));
      items.forEach((p) => seen.add(p.id));
      return { ...s, items, noMorphIds };
    });
  return (
    <>
      {rendered.map((s) => (
        <section key={s.title} className="container-page py-6">
          <SectionHeading title={s.title} href={s.href} />
          <ProductGrid products={s.items} noMorphIds={s.noMorphIds} />
        </section>
      ))}
    </>
  );
}

function SellBanner() {
  return (
    <section className="container-page py-8">
      <div className="bg-muted/50 flex flex-col items-start justify-between gap-5 rounded-lg border p-6 md:flex-row md:items-center md:p-8">
        <div className="max-w-2xl space-y-1">
          <h2 className="text-xl font-semibold">Do you sell electrical products or offer installation services?</h2>
          <p className="text-muted-foreground">
            Open a store on Agatesedge. List your stock and receive orders from across Nigeria, or list your installation and repair
            work and receive job requests from customers near you.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Button size="lg" asChild className="h-11 px-6">
            <Link href="/sell">Apply to sell</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
