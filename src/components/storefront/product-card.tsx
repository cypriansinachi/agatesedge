import Link from "next/link";
import { ViewTransition } from "react";
import { Badge } from "@/components/ui/badge";
import type { ProductCardData } from "@/server/services/catalog.service";
import { Price, RatingStars } from "../shared/misc";
import { ProductImage } from "../shared/product-image";

/**
 * @param morph when true the image morphs into the product page gallery on navigation.
 *              Disable it when the same product may appear twice on a page.
 */
export function ProductCard({ product, morph = true }: { product: ProductCardData; morph?: boolean }) {
  const image = product.images[0];
  const picture = (
    <ProductImage
      src={image?.url}
      alt={image?.alt ?? product.name}
      className="rounded-none transition-transform duration-500 ease-out group-hover:scale-105"
    />
  );
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group bg-card flex flex-col overflow-hidden rounded-xl border transition duration-300 ease-out hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/5"
    >
      <div className="relative overflow-hidden">
        {morph ? (
          <ViewTransition name={`product-${product.id}`} share="product-morph" default="none">
            {picture}
          </ViewTransition>
        ) : (
          picture
        )}
        <div className="absolute top-2 left-2 flex gap-1">
          {product.condition !== "NEW" && (
            <Badge variant="secondary" className="bg-white/90 text-zinc-800">
              {product.condition === "REFURBISHED" ? "Refurbished" : "Used"}
            </Badge>
          )}
          {product.stockQty === 0 && <Badge className="bg-zinc-900/85 text-white">Sold out</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {product.brand && <p className="text-muted-foreground text-xs">{product.brand.name}</p>}
        <h3 className="group-hover:text-primary line-clamp-2 text-sm leading-snug font-medium">{product.name}</h3>
        {product.ratingCount > 0 && <RatingStars value={product.ratingAvg} count={product.ratingCount} />}
        <div className="mt-auto pt-1">
          <Price priceKobo={product.priceKobo} compareAtKobo={product.compareAtKobo} size="sm" />
          <p className="text-muted-foreground mt-0.5 truncate text-xs">by {product.vendor.storeName}</p>
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, noMorphIds }: { products: ProductCardData[]; noMorphIds?: Set<string> }) {
  return (
    <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} morph={!noMorphIds?.has(p.id)} />
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-xl border">
          <div className="skeleton-shimmer aspect-square" />
          <div className="space-y-2 p-3">
            <div className="skeleton-shimmer h-3 w-1/3 rounded" />
            <div className="skeleton-shimmer h-4 w-full rounded" />
            <div className="skeleton-shimmer h-4 w-1/2 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
