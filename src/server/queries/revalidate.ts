import { revalidateTag } from "next/cache";

/**
 * Marks storefront product data (stock, sold counts) as stale after a sale.
 * Cache refresh is best-effort: it must never change the outcome of a payment,
 * so failures (e.g. when called outside a Next.js request) are only logged.
 */
export function refreshProductCache() {
  try {
    revalidateTag("products", "max");
  } catch (error) {
    if (process.env.NODE_ENV !== "test") console.warn("[cache] could not revalidate products", error);
  }
}
