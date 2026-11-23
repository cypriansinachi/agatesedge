/**
 * Storefront (public) catalog queries. Only ACTIVE products from APPROVED
 * vendors are ever visible to shoppers.
 */
import { db, type Prisma } from "@/lib/db";
import type { ProductCondition } from "@/generated/prisma/enums";

export const publicProductWhere = {
  status: "ACTIVE",
  vendor: { status: "APPROVED" },
} satisfies Prisma.ProductWhereInput;

export const productCardSelect = {
  id: true,
  name: true,
  slug: true,
  priceKobo: true,
  compareAtKobo: true,
  stockQty: true,
  condition: true,
  ratingAvg: true,
  ratingCount: true,
  soldCount: true,
  isFeatured: true,
  images: { select: { url: true, alt: true }, orderBy: { sortOrder: "asc" }, take: 1 },
  brand: { select: { name: true, slug: true } },
  vendor: { select: { storeName: true, slug: true } },
} satisfies Prisma.ProductSelect;

export type ProductCardData = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

export const SORT_OPTIONS = {
  relevance: "Best match",
  popular: "Best selling",
  newest: "Newest",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  rating: "Top rated",
} as const;
export type SortOption = keyof typeof SORT_OPTIONS;

export interface ProductSearchParams {
  q?: string;
  categorySlug?: string;
  brandSlugs?: string[];
  minPriceKobo?: number;
  maxPriceKobo?: number;
  conditions?: ProductCondition[];
  minRating?: number;
  inStock?: boolean;
  vendorId?: string;
  sort?: SortOption;
  page?: number;
  pageSize?: number;
}

function orderByFor(sort: SortOption = "relevance"): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "popular":
      return [{ soldCount: "desc" }, { createdAt: "desc" }];
    case "newest":
      return [{ createdAt: "desc" }];
    case "price_asc":
      return [{ priceKobo: "asc" }];
    case "price_desc":
      return [{ priceKobo: "desc" }];
    case "rating":
      return [{ ratingAvg: "desc" }, { ratingCount: "desc" }];
    default:
      return [{ isFeatured: "desc" }, { soldCount: "desc" }, { createdAt: "desc" }];
  }
}

/** Returns a category id plus all descendant ids (two levels deep is enough for this catalog). */
async function categoryIdsFor(slug: string): Promise<string[] | null> {
  const category = await db.category.findUnique({
    where: { slug },
    select: { id: true, children: { select: { id: true, children: { select: { id: true } } } } },
  });
  if (!category) return null;
  return [
    category.id,
    ...category.children.flatMap((c) => [c.id, ...c.children.map((g) => g.id)]),
  ];
}

export async function searchProducts(params: ProductSearchParams) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 24));

  const and: Prisma.ProductWhereInput[] = [publicProductWhere];

  if (params.q?.trim()) {
    const terms = params.q.trim().split(/\s+/).slice(0, 6);
    for (const term of terms) {
      and.push({
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { shortDescription: { contains: term, mode: "insensitive" } },
          { brand: { name: { contains: term, mode: "insensitive" } } },
          { category: { name: { contains: term, mode: "insensitive" } } },
        ],
      });
    }
  }
  if (params.categorySlug) {
    const ids = await categoryIdsFor(params.categorySlug);
    and.push({ categoryId: { in: ids ?? [] } });
  }
  if (params.brandSlugs?.length) and.push({ brand: { slug: { in: params.brandSlugs } } });
  if (params.minPriceKobo != null) and.push({ priceKobo: { gte: params.minPriceKobo } });
  if (params.maxPriceKobo != null) and.push({ priceKobo: { lte: params.maxPriceKobo } });
  if (params.conditions?.length) and.push({ condition: { in: params.conditions } });
  if (params.minRating) and.push({ ratingAvg: { gte: params.minRating } });
  if (params.inStock) and.push({ stockQty: { gt: 0 } });
  if (params.vendorId) and.push({ vendorId: params.vendorId });

  const where: Prisma.ProductWhereInput = { AND: and };

  const [items, total] = await Promise.all([
    db.product.findMany({
      where,
      select: productCardSelect,
      orderBy: orderByFor(params.sort),
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.product.count({ where }),
  ]);

  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Brands that have visible products in the given category (for filter facets). */
export async function getBrandFacets(categorySlug?: string) {
  const categoryIds = categorySlug ? await categoryIdsFor(categorySlug) : null;
  const groups = await db.product.groupBy({
    by: ["brandId"],
    where: { ...publicProductWhere, ...(categoryIds ? { categoryId: { in: categoryIds } } : {}), brandId: { not: null } },
    _count: { _all: true },
  });
  const brands = await db.brand.findMany({
    where: { id: { in: groups.map((g) => g.brandId!).filter(Boolean) } },
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });
  const counts = new Map(groups.map((g) => [g.brandId, g._count._all]));
  return brands.map((b) => ({ ...b, count: counts.get(b.id) ?? 0 }));
}

export async function getCategoryTree() {
  return db.category.findMany({
    where: { parentId: null, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      icon: true,
      description: true,
      children: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true },
      },
    },
  });
}

export async function getCategoryBySlug(slug: string) {
  return db.category.findUnique({
    where: { slug },
    include: {
      parent: { select: { name: true, slug: true } },
      children: { where: { isActive: true }, select: { name: true, slug: true }, orderBy: { sortOrder: "asc" } },
    },
  });
}

export async function getProductBySlug(slug: string) {
  return db.product.findFirst({
    where: { slug, ...publicProductWhere },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      brand: true,
      category: { include: { parent: { select: { name: true, slug: true } } } },
      vendor: {
        select: { id: true, userId: true, storeName: true, slug: true, logoUrl: true, city: true, state: true, createdAt: true },
      },
    },
  });
}

export async function getProductReviews(productId: string, take = 10) {
  const [reviews, distribution] = await Promise.all([
    db.review.findMany({
      where: { productId, isHidden: false },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take,
    }),
    db.review.groupBy({
      by: ["rating"],
      where: { productId, isHidden: false },
      _count: { _all: true },
    }),
  ]);
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const d of distribution) counts[d.rating] = d._count._all;
  return { reviews, distribution: counts };
}

export async function getRelatedProducts(product: { id: string; categoryId: string }, take = 8) {
  return db.product.findMany({
    where: { ...publicProductWhere, categoryId: product.categoryId, id: { not: product.id } },
    select: productCardSelect,
    orderBy: [{ soldCount: "desc" }],
    take,
  });
}

export async function getHomeRails() {
  const [featured, deals, newest, bestSellers] = await Promise.all([
    db.product.findMany({
      where: { ...publicProductWhere, isFeatured: true },
      select: productCardSelect,
      orderBy: { soldCount: "desc" },
      take: 8,
    }),
    db.product.findMany({
      where: { ...publicProductWhere, compareAtKobo: { not: null } },
      select: productCardSelect,
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
    db.product.findMany({ where: publicProductWhere, select: productCardSelect, orderBy: { createdAt: "desc" }, take: 8 }),
    db.product.findMany({ where: publicProductWhere, select: productCardSelect, orderBy: { soldCount: "desc" }, take: 8 }),
  ]);
  return {
    featured,
    deals: deals.filter((p) => p.compareAtKobo != null && p.compareAtKobo > p.priceKobo).slice(0, 8),
    newest,
    bestSellers,
  };
}

export async function getStorefront(slug: string) {
  const vendor = await db.vendorProfile.findFirst({
    where: { slug, status: "APPROVED" },
    select: {
      id: true,
      storeName: true,
      slug: true,
      description: true,
      logoUrl: true,
      city: true,
      state: true,
      createdAt: true,
      yearsExperience: true,
      qualifications: true,
    },
  });
  if (!vendor) return null;
  const [productCount, rating] = await Promise.all([
    db.product.count({ where: { ...publicProductWhere, vendorId: vendor.id } }),
    db.review.aggregate({
      where: { isHidden: false, product: { vendorId: vendor.id } },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);
  return {
    ...vendor,
    productCount,
    ratingAvg: rating._avg.rating ?? 0,
    ratingCount: rating._count._all,
  };
}

export async function listBrands() {
  return db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } });
}

export async function listAllCategoriesFlat() {
  return db.category.findMany({
    orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true, parentId: true, specTemplate: true, isActive: true },
  });
}
