import { db } from "@/lib/db";
import { productCardSelect, publicProductWhere } from "./catalog.service";

export async function toggleWishlist(userId: string, productId: string): Promise<boolean> {
  const existing = await db.wishlistItem.findUnique({ where: { userId_productId: { userId, productId } } });
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    return false;
  }
  await db.wishlistItem.create({ data: { userId, productId } });
  return true;
}

export async function isWishlisted(userId: string, productId: string) {
  return !!(await db.wishlistItem.findUnique({ where: { userId_productId: { userId, productId } } }));
}

export async function listWishlist(userId: string) {
  const rows = await db.wishlistItem.findMany({
    where: { userId, product: publicProductWhere },
    orderBy: { createdAt: "desc" },
    select: { id: true, product: { select: productCardSelect } },
  });
  return rows.map((r) => r.product);
}
