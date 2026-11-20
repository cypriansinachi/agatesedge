import { AlertCircle, ShoppingCart, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/misc";
import { ProductImage } from "@/components/shared/product-image";
import { CartQuantity, RemoveCartItem } from "@/components/storefront/cart-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";
import { getCheckoutQuote } from "@/server/services/order.service";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Your cart</h1>
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
            <Skeleton className="h-96" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <CartContent />
      </Suspense>
    </div>
  );
}

async function CartContent() {
  const user = await requireUser("/cart");
  const { cart, quote, vendorNames } = await getCheckoutQuote(user.id);

  if (cart.items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingCart />}
        title="Your cart is empty"
        description="Browse thousands of genuine electronics from verified vendors."
        action={
          <Button asChild>
            <Link href="/products">Start shopping</Link>
          </Button>
        }
      />
    );
  }

  const issueByItem = new Map(cart.issues.map((i) => [i.itemId, i.message]));
  const itemsByVendor = new Map<string, typeof cart.items>();
  for (const item of cart.items) {
    const list = itemsByVendor.get(item.product.vendorId) ?? [];
    list.push(item);
    itemsByVendor.set(item.product.vendorId, list);
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        {quote.groups.length > 1 && (
          <p className="text-muted-foreground text-sm">
            Your cart contains items from {quote.groups.length} sellers. Each seller ships separately, but you pay once.
          </p>
        )}
        {[...itemsByVendor.entries()].map(([vendorId, items]) => {
          const group = quote.groups.find((g) => g.vendorId === vendorId);
          return (
            <Card key={vendorId} className="gap-0 py-0">
              <div className="bg-muted/40 flex items-center justify-between border-b px-4 py-3 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <Store className="size-4" /> {vendorNames[vendorId]}
                </span>
                {group && (
                  <span className="text-muted-foreground">
                    Delivery: {group.shippingKobo === 0 ? "Free" : formatNaira(group.shippingKobo)}
                  </span>
                )}
              </div>
              <ul className="divide-y">
                {items.map((item) => (
                  <li key={item.id} className="flex gap-4 p-4">
                    <Link href={`/products/${item.product.slug}`} className="w-20 shrink-0 sm:w-24">
                      <ProductImage src={item.product.images[0]?.url} alt={item.product.name} sizes="96px" />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="flex items-start justify-between gap-3">
                        <Link href={`/products/${item.product.slug}`} className="line-clamp-2 font-medium hover:underline">
                          {item.product.name}
                        </Link>
                        <p className="font-semibold whitespace-nowrap tabular-nums">
                          {formatNaira(item.product.priceKobo * item.quantity)}
                        </p>
                      </div>
                      <p className="text-muted-foreground text-sm">{formatNaira(item.product.priceKobo)} each</p>
                      {issueByItem.has(item.id) && (
                        <p className="text-destructive flex items-center gap-1 text-sm">
                          <AlertCircle className="size-4" /> {issueByItem.get(item.id)}
                        </p>
                      )}
                      <div className="mt-auto flex items-center gap-2">
                        <CartQuantity itemId={item.id} quantity={item.quantity} max={item.product.stockQty} />
                        <RemoveCartItem itemId={item.id} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle>Order summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Items ({cart.itemCount})</span>
            <span className="tabular-nums">{formatNaira(quote.subtotalKobo)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Delivery ({quote.groups.length} seller{quote.groups.length > 1 ? "s" : ""})</span>
            <span className="tabular-nums">{quote.shippingKobo === 0 ? "Free" : formatNaira(quote.shippingKobo)}</span>
          </div>
          <Separator />
          <div className="flex justify-between text-base font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatNaira(quote.totalKobo)}</span>
          </div>
          {cart.issues.length > 0 ? (
            <p className="text-destructive text-sm">Please fix the highlighted items before checking out.</p>
          ) : null}
          <Button size="lg" className="h-11 w-full" asChild={cart.issues.length === 0} disabled={cart.issues.length > 0}>
            {cart.issues.length === 0 ? <Link href="/checkout">Proceed to checkout</Link> : <span>Proceed to checkout</span>}
          </Button>
          <Button variant="ghost" className="w-full" asChild>
            <Link href="/products">Continue shopping</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
