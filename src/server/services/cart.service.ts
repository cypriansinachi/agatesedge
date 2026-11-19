import { db } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";

export const MAX_QTY_PER_ITEM = 10;

const cartInclude = {
  items: {
    orderBy: { addedAt: "asc" },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          priceKobo: true,
          compareAtKobo: true,
          stockQty: true,
          status: true,
          vendorId: true,
          images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
          vendor: { select: { id: true, storeName: true, slug: true, status: true, commissionBps: true } },
        },
      },
    },
  },
} as const;

export type CartIssue = { itemId: string; productId: string; message: string };

export async function getCart(userId: string) {
  const cart = await db.cart.findUnique({ where: { userId }, include: cartInclude });
  const items = cart?.items ?? [];

  const issues: CartIssue[] = [];
  for (const item of items) {
    const p = item.product;
    if (p.status !== "ACTIVE" || p.vendor.status !== "APPROVED") {
      issues.push({ itemId: item.id, productId: p.id, message: "This item is no longer available" });
    } else if (p.stockQty <= 0) {
      issues.push({ itemId: item.id, productId: p.id, message: "Out of stock" });
    } else if (item.quantity > p.stockQty) {
      issues.push({ itemId: item.id, productId: p.id, message: `Only ${p.stockQty} left in stock` });
    }
  }

  const subtotalKobo = items.reduce((sum, i) => sum + i.product.priceKobo * i.quantity, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  return { id: cart?.id ?? null, items, issues, subtotalKobo, itemCount };
}

export type CartView = Awaited<ReturnType<typeof getCart>>;

export async function cartItemCount(userId: string): Promise<number> {
  const agg = await db.cartItem.aggregate({ where: { cart: { userId } }, _sum: { quantity: true } });
  return agg._sum.quantity ?? 0;
}

async function loadPurchasableProduct(productId: string) {
  const product = await db.product.findUnique({
    where: { id: productId },
    select: { id: true, stockQty: true, status: true, vendor: { select: { status: true, userId: true } } },
  });
  if (!product || product.status !== "ACTIVE" || product.vendor.status !== "APPROVED") {
    throw new NotFoundError("Product");
  }
  return product;
}

export async function addToCart(userId: string, productId: string, quantity = 1) {
  if (!Number.isInteger(quantity) || quantity < 1) throw new AppError("Invalid quantity");
  const product = await loadPurchasableProduct(productId);
  if (product.vendor.userId === userId) throw new AppError("You cannot buy your own product");
  if (product.stockQty <= 0) throw new AppError("This product is out of stock");

  const cart = await db.cart.upsert({ where: { userId }, create: { userId }, update: {} });
  const existing = await db.cartItem.findUnique({ where: { cartId_productId: { cartId: cart.id, productId } } });
  const newQty = Math.min((existing?.quantity ?? 0) + quantity, MAX_QTY_PER_ITEM, product.stockQty);

  await db.cartItem.upsert({
    where: { cartId_productId: { cartId: cart.id, productId } },
    create: { cartId: cart.id, productId, quantity: newQty },
    update: { quantity: newQty },
  });
  return { quantity: newQty };
}

export async function updateCartItem(userId: string, itemId: string, quantity: number) {
  const item = await db.cartItem.findFirst({
    where: { id: itemId, cart: { userId } },
    include: { product: { select: { stockQty: true } } },
  });
  if (!item) throw new NotFoundError("Cart item");
  if (quantity <= 0) {
    await db.cartItem.delete({ where: { id: itemId } });
    return;
  }
  const qty = Math.min(quantity, MAX_QTY_PER_ITEM, Math.max(1, item.product.stockQty));
  await db.cartItem.update({ where: { id: itemId }, data: { quantity: qty } });
}

export async function removeCartItem(userId: string, itemId: string) {
  await db.cartItem.deleteMany({ where: { id: itemId, cart: { userId } } });
}

export async function clearCart(userId: string) {
  await db.cartItem.deleteMany({ where: { cart: { userId } } });
}
