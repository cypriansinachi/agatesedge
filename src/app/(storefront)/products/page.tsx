import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogView } from "@/components/storefront/catalog-view";
import { CategoryIcon } from "@/components/storefront/category-icon";
import { ProductGridSkeleton } from "@/components/storefront/product-card";
import { getCachedCategoryTree } from "@/server/queries/cached";

export const metadata: Metadata = { title: "All products" };

export default function ProductsPage(props: PageProps<"/products">) {
  return (
    <div className="container-page space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Shop electronics</h1>
        <p className="text-muted-foreground text-sm">Compare prices from verified vendors across Nigeria.</p>
      </div>
      <Suspense fallback={<ProductGridSkeleton count={12} />}>
        <ProductsContent {...props} />
      </Suspense>
    </div>
  );
}

async function ProductsContent({ searchParams }: PageProps<"/products">) {
  const sp = await searchParams;
  const categories = await getCachedCategoryTree();
  return (
    <div className="space-y-6">
      {!sp.q && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/category/${c.slug}`}
              className="hover:border-primary/50 flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm"
            >
              <CategoryIcon name={c.icon} className="size-4" /> {c.name}
            </Link>
          ))}
        </div>
      )}
      <CatalogView searchParams={sp} basePath="/products" />
    </div>
  );
}
