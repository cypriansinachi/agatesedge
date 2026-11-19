"use client";

import { Heart, ShoppingCart, Zap } from "lucide-react";
import { useState } from "react";
import { NativeSelect } from "@/components/shared/form-field";
import { cn } from "@/lib/utils";
import { addToCartAction, buyNowAction, toggleWishlistAction } from "@/server/actions/shop";
import { ActionForm, SubmitButton } from "../shared/action-form";

export function PurchasePanel({
  productId,
  slug,
  stockQty,
  disabledReason,
}: {
  productId: string;
  slug: string;
  stockQty: number;
  disabledReason?: string;
}) {
  const [qty, setQty] = useState(1);
  const max = Math.min(10, stockQty);

  if (stockQty <= 0 || disabledReason) {
    return (
      <div className="bg-muted text-muted-foreground rounded-lg p-4 text-sm">{disabledReason ?? "This product is currently out of stock."}</div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <label htmlFor="qty" className="text-sm font-medium">
          Quantity
        </label>
        <NativeSelect id="qty" value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-20">
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </NativeSelect>
        {stockQty <= 5 && <span className="text-sm text-amber-600 dark:text-amber-400">Only {stockQty} left</span>}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <ActionForm action={addToCartAction} className="flex-1">
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="quantity" value={qty} />
          <SubmitButton size="lg" variant="outline" className="h-11 w-full" pendingText="Adding…">
            <ShoppingCart /> Add to cart
          </SubmitButton>
        </ActionForm>
        <ActionForm action={buyNowAction} className="flex-1" successToast={false}>
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="quantity" value={qty} />
          <SubmitButton size="lg" className="h-11 w-full" pendingText="Please wait…">
            <Zap /> Buy now
          </SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}

export function WishlistButton({ productId, slug, saved }: { productId: string; slug: string; saved: boolean }) {
  return (
    <ActionForm action={toggleWishlistAction}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="slug" value={slug} />
      <SubmitButton variant="ghost" size="sm" pendingText="Saving…">
        <Heart className={cn(saved && "fill-rose-500 text-rose-500")} />
        {saved ? "Saved" : "Save to wishlist"}
      </SubmitButton>
    </ActionForm>
  );
}
