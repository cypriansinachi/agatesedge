import { ArrowRight, BadgeCheck, Lock, RotateCcw, Truck } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandMark } from "@/components/shared/brand";
import { CategoryIcon } from "@/components/storefront/category-icon";
import { ProductGrid, ProductGridSkeleton } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getCachedCategoryTree, getCachedHomeRails } from "@/server/queries/cached";

export default function HomePage() {
  return (
    <>
      <Hero />
      <section className="container-page py-10">
        <h2 className="mb-4 text-xl font-semibold">Shop by category</h2>
        <Suspense
          fallback={
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          }
        >
          <CategoryTiles />
        </Suspense>
      </section>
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
      <ValueProps />
      <SellBanner />
    </>
  );
}

function Hero() {
  const tiles = [
    { title: "Electrical", note: "Cables, switches, breakers", slug: "electrical", icon: "PlugZap" },
    { title: "Networking", note: "Routers, switches, Wi‑Fi", slug: "computer-networking", icon: "Network" },
    { title: "Phones & Tablets", note: "Brand new & UK used", slug: "phones-tablets", icon: "Smartphone" },
    { title: "Power & Solar", note: "Inverters, panels, batteries", slug: "power-energy", icon: "BatteryCharging" },
  ];
  return (
    <section className="bg-brand-blue-deep relative overflow-hidden text-white">
      {/* brand glow: blue wash with a red spark, echoing the logo's light bulb */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="bg-primary absolute -top-40 -left-32 size-[34rem] rounded-full opacity-60 blur-3xl dark:opacity-40" />
        <div className="bg-brand-red absolute -right-24 -bottom-48 size-[26rem] rounded-full opacity-25 blur-3xl" />
        <BrandMark className="absolute -right-10 -bottom-6 hidden h-72 w-80 text-white opacity-[0.06] lg:block" />
      </div>
      <div className="container-page relative grid items-center gap-10 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
        <div className="stagger space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <span className="bg-brand-red size-1.5 rounded-full" /> Verified vendors · Secure Flutterwave checkout
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight text-balance md:text-5xl lg:text-6xl">
            Power, light &amp; connectivity —{" "}
            <span className="relative whitespace-nowrap">
              <span className="relative z-10">delivered.</span>
              <span aria-hidden className="bg-brand-red/80 absolute inset-x-0 bottom-1 z-0 h-2.5 rounded-full md:h-3" />
            </span>
          </h1>
          <p className="max-w-xl text-lg text-white/75">
            Electrical supplies, networking gear, phones, laptops and solar from trusted Nigerian vendors — one cart, one payment,
            tracked to your door or site.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" asChild className="text-brand-blue-deep h-11 bg-white px-5 hover:bg-white/90">
              <Link href="/products">
                Start shopping <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="h-11 border-white/30 bg-transparent px-5 text-white hover:bg-white/10 hover:text-white">
              <Link href="/sell">Become a vendor</Link>
            </Button>
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 pt-2 text-sm text-white/70">
            <div><dt className="sr-only">Payments</dt><dd>Card · Transfer · USSD</dd></div>
            <div><dt className="sr-only">Delivery</dt><dd>Nationwide delivery</dd></div>
            <div><dt className="sr-only">Protection</dt><dd>Paid on delivery to vendors</dd></div>
          </dl>
        </div>
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4">
          {tiles.map((tile) => (
            <Link
              key={tile.slug}
              href={`/category/${tile.slug}`}
              className="group flex aspect-[5/4] flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.07] p-4 backdrop-blur transition duration-300 ease-out hover:-translate-y-1 hover:border-white/30 hover:bg-white/[0.12] sm:p-5"
            >
              <span className="grid size-11 place-items-center rounded-xl text-brand-blue-deep bg-white shadow-sm transition-transform duration-300 group-hover:scale-110">
                <CategoryIcon name={tile.icon} className="size-6" />
              </span>
              <span>
                <span className="block text-base font-semibold sm:text-lg">{tile.title}</span>
                <span className="block text-xs text-white/65 sm:text-sm">{tile.note}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
      <div aria-hidden className="from-brand-red via-primary h-1 bg-gradient-to-r to-transparent" />
    </section>
  );
}

async function CategoryTiles() {
  await connection();
  const categories = await getCachedCategoryTree();
  return (
    <div className="stagger grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {categories.map((c) => (
        <Link
          key={c.id}
          href={`/category/${c.slug}`}
          className="group bg-card hover:border-primary/40 hover:text-primary flex flex-col items-center gap-2 rounded-xl border px-2 py-4 text-center text-xs font-medium transition duration-300 hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground grid size-11 place-items-center rounded-full transition-colors duration-300">
            <CategoryIcon name={c.icon} className="size-5" />
          </span>
          {c.name}
        </Link>
      ))}
    </div>
  );
}

async function HomeRails() {
  await connection();
  const rails = await getCachedHomeRails();
  const sections = [
    { title: "Featured picks", href: "/products?sort=relevance", items: rails.featured },
    { title: "Deals & discounts", href: "/products?sort=price_asc", items: rails.deals },
    { title: "Best sellers", href: "/products?sort=popular", items: rails.bestSellers },
    { title: "New arrivals", href: "/products?sort=newest", items: rails.newest },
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
            <div className="mb-4 flex items-end justify-between">
              <h2 className="text-xl font-semibold">{s.title}</h2>
              <Link href={s.href} className="text-primary text-sm font-medium hover:underline">
                See all
              </Link>
            </div>
            <ProductGrid products={s.items} noMorphIds={s.noMorphIds} />
          </section>
        ))}
    </>
  );
}

function ValueProps() {
  const items = [
    { icon: BadgeCheck, title: "Verified vendors", body: "Every store is reviewed and approved before it can sell." },
    { icon: Lock, title: "Secure payments", body: "Pay with card, bank transfer or USSD via Flutterwave." },
    { icon: Truck, title: "Track every shipment", body: "Multi-vendor orders are split and tracked per seller." },
    { icon: RotateCcw, title: "Buyer protection", body: "Vendors are paid only after your order is delivered." },
  ];
  return (
    <section className="container-page py-10">
      <div className="grid gap-4 rounded-2xl border p-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex gap-3">
            <Icon className="text-primary mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-muted-foreground text-sm">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SellBanner() {
  return (
    <section className="container-page py-6">
      <div className="bg-brand-blue-deep relative flex flex-col items-start justify-between gap-4 overflow-hidden rounded-2xl p-8 text-white md:flex-row md:items-center">
        <div aria-hidden className="bg-brand-red absolute -top-20 -right-10 size-64 rounded-full opacity-25 blur-3xl" />
        <div className="relative">
          <h2 className="text-2xl font-bold">Sell electrical &amp; electronics nationwide</h2>
          <p className="text-white/75">Open your store in minutes. Manage inventory, orders and payouts from one dashboard.</p>
        </div>
        <Button size="lg" asChild className="bg-brand-red text-brand-red-foreground hover:bg-brand-red/90 relative h-11 px-5">
          <Link href="/sell">
            Open a store <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}
