import { Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader } from "@/components/shared/misc";
import { ProductGrid, ProductGridSkeleton } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/rbac";
import { listWishlist } from "@/server/services/wishlist.service";

export const metadata: Metadata = { title: "Wishlist" };

export default function WishlistPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Wishlist" description="Products you saved for later." />
      <Suspense fallback={<ProductGridSkeleton count={4} />}>
        <Wishlist />
      </Suspense>
    </div>
  );
}

async function Wishlist() {
  const user = await requireUser("/account/wishlist");
  const products = await listWishlist(user.id);
  if (products.length === 0) {
    return (
      <EmptyState
        icon={<Heart />}
        title="Your wishlist is empty"
        description="Tap “Save to wishlist” on any product to keep track of it."
        action={
          <Button asChild>
            <Link href="/products">Browse products</Link>
          </Button>
        }
      />
    );
  }
  return <ProductGrid products={products} />;
}
