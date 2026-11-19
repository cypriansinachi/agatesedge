"use client";

import { useState, ViewTransition } from "react";
import { cn } from "@/lib/utils";
import { ProductImage } from "../shared/product-image";

export function ProductGallery({
  images,
  name,
  productId,
}: {
  images: Array<{ id: string; url: string; alt: string | null }>;
  name: string;
  productId: string;
}) {
  const [active, setActive] = useState(0);
  const current = images[active];
  return (
    <div className="space-y-3">
      <ViewTransition name={`product-${productId}`} share="product-morph" default="none">
        <ProductImage src={current?.url} alt={current?.alt ?? name} className="rounded-2xl border" sizes="(max-width: 768px) 100vw, 50vw" priority />
      </ViewTransition>
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              className={cn("overflow-hidden rounded-lg border-2", i === active ? "border-primary" : "border-transparent")}
            >
              <ProductImage src={img.url} alt={img.alt ?? name} sizes="120px" className="rounded-none" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
