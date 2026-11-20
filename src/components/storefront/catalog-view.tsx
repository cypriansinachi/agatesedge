import { SearchX, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/shared/misc";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { koboToNaira, nairaToKobo } from "@/lib/money";
import type { ProductCondition } from "@/generated/prisma/enums";
import {
  getBrandFacets,
  type ProductSearchParams,
  searchProducts,
  SORT_OPTIONS,
  type SortOption,
} from "@/server/services/catalog.service";
import { ProductGrid } from "./product-card";
import { SortSelect } from "./sort-select";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const list = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const num = (v: string | string[] | undefined) => {
  const n = Number(first(v));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function parseCatalogParams(sp: RawSearchParams, categorySlug?: string): ProductSearchParams {
  const sort = first(sp.sort);
  const minNaira = num(sp.min);
  const maxNaira = num(sp.max);
  return {
    q: first(sp.q)?.slice(0, 100),
    categorySlug: categorySlug ?? first(sp.category),
    brandSlugs: list(sp.brand),
    minPriceKobo: minNaira ? nairaToKobo(minNaira) : undefined,
    maxPriceKobo: maxNaira ? nairaToKobo(maxNaira) : undefined,
    conditions: list(sp.condition).filter((c): c is ProductCondition => ["NEW", "REFURBISHED", "USED"].includes(c)),
    minRating: num(sp.rating),
    inStock: first(sp.stock) === "1",
    sort: sort && sort in SORT_OPTIONS ? (sort as SortOption) : "relevance",
    page: num(sp.page) ?? 1,
    pageSize: 24,
  };
}

/** Product listing with filter sidebar; used by /products, /category/[slug] and /stores/[slug]. */
export async function CatalogView({
  searchParams,
  basePath,
  categorySlug,
  vendorId,
  hideCategoryFilter,
}: {
  searchParams: RawSearchParams;
  basePath: string;
  categorySlug?: string;
  vendorId?: string;
  hideCategoryFilter?: boolean;
}) {
  const params = { ...parseCatalogParams(searchParams, categorySlug), vendorId };
  const [result, brands] = await Promise.all([searchProducts(params), getBrandFacets(params.categorySlug)]);

  const activeFilters =
    (params.brandSlugs?.length ?? 0) +
    (params.conditions?.length ?? 0) +
    (params.minPriceKobo ? 1 : 0) +
    (params.maxPriceKobo ? 1 : 0) +
    (params.minRating ? 1 : 0) +
    (params.inStock ? 1 : 0);

  const filters = (
    <form action={basePath} className="space-y-6">
      {params.q && <input type="hidden" name="q" value={params.q} />}
      {params.sort && params.sort !== "relevance" && <input type="hidden" name="sort" value={params.sort} />}
      {!hideCategoryFilter && !categorySlug && params.categorySlug && (
        <input type="hidden" name="category" value={params.categorySlug} />
      )}

      {brands.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">Brand</legend>
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {brands.map((b) => (
              <Label key={b.id} className="flex items-center gap-2 font-normal">
                <Checkbox name="brand" value={b.slug} defaultChecked={params.brandSlugs?.includes(b.slug)} />
                <span className="flex-1">{b.name}</span>
                <span className="text-muted-foreground text-xs">{b.count}</span>
              </Label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Price (₦)</legend>
        <div className="flex items-center gap-2">
          <Input name="min" type="number" min={0} placeholder="Min" aria-label="Minimum price (₦)" defaultValue={params.minPriceKobo ? koboToNaira(params.minPriceKobo) : ""} />
          <span className="text-muted-foreground">–</span>
          <Input name="max" type="number" min={0} placeholder="Max" aria-label="Maximum price (₦)" defaultValue={params.maxPriceKobo ? koboToNaira(params.maxPriceKobo) : ""} />
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Condition</legend>
        {(["NEW", "REFURBISHED", "USED"] as const).map((c) => (
          <Label key={c} className="flex items-center gap-2 font-normal">
            <Checkbox name="condition" value={c} defaultChecked={params.conditions?.includes(c)} />
            {c === "NEW" ? "Brand new" : c === "REFURBISHED" ? "Refurbished" : "Used"}
          </Label>
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Customer rating</legend>
        {[4, 3].map((r) => (
          <Label key={r} className="flex items-center gap-2 font-normal">
            <input type="radio" name="rating" value={r} defaultChecked={params.minRating === r} className="accent-primary size-4" />
            {r}★ & up
          </Label>
        ))}
      </fieldset>

      <Label className="flex items-center gap-2 font-normal">
        <Checkbox name="stock" value="1" defaultChecked={params.inStock} />
        In stock only
      </Label>

      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          Apply filters
        </Button>
        {activeFilters > 0 && (
          <Button variant="outline" asChild>
            <Link href={params.q ? `${basePath}?q=${encodeURIComponent(params.q)}` : basePath}>Clear</Link>
          </Button>
        )}
      </div>
    </form>
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="hidden lg:block">{filters}</aside>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-sm">
            {result.total} {result.total === 1 ? "product" : "products"}
            {params.q && (
              <>
                {" "}for <span className="text-foreground font-medium">&ldquo;{params.q}&rdquo;</span>
              </>
            )}
          </p>
          <div className="flex items-center gap-2">
            <details className="lg:hidden">
              <summary className="hover:bg-muted flex cursor-pointer list-none items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm">
                <SlidersHorizontal className="size-4" /> Filters{activeFilters ? ` (${activeFilters})` : ""}
              </summary>
              <div className="bg-background absolute right-4 left-4 z-20 mt-2 rounded-xl border p-4 shadow-lg">{filters}</div>
            </details>
            <SortSelect value={params.sort ?? "relevance"} />
          </div>
        </div>
        {result.items.length === 0 ? (
          <EmptyState
            icon={<SearchX />}
            title="No products match your search"
            description="Try removing some filters or searching for something else."
            action={
              <Button variant="outline" asChild>
                <Link href="/products">Browse all products</Link>
              </Button>
            }
          />
        ) : (
          <ProductGrid products={result.items} />
        )}
        <PaginationLinks page={result.page} pageSize={result.pageSize} total={result.total} basePath={basePath} searchParams={searchParams} />
      </div>
    </div>
  );
}
