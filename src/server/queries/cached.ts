/**
 * Cached read models (Next.js `use cache`). Only call these from components
 * that are already dynamic (after a runtime API or `connection()`), so the
 * build never needs a database connection.
 *
 * Invalidation: server actions call updateTag("categories" | "products").
 */
import { cacheLife, cacheTag } from "next/cache";
import { getGateway } from "@/lib/flutterwave";
import { getCategoryTree, getHomeRails } from "../services/catalog.service";

export async function getCachedCategoryTree() {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");
  return getCategoryTree();
}

export async function getCachedHomeRails() {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");
  return getHomeRails();
}

/** Nigerian bank list from the payment gateway (changes rarely). */
export async function getCachedBanks() {
  "use cache";
  cacheLife("days");
  cacheTag("banks");
  return getGateway().listBanks();
}
