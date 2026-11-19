/**
 * Vendor product management and admin moderation.
 */
import { db, type Prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { randomSuffix, slugify } from "@/lib/format";
import type { ProductStatus } from "@/generated/prisma/enums";
import type { ProductInput } from "@/lib/validators/product";
import type { SpecValues } from "../domain/specs";
import { audit } from "./audit.service";
import { notify, notifyAdmins } from "./notification.service";
import { getSettings } from "./settings.service";

async function assertCategory(categoryId: string) {
  const category = await db.category.findUnique({ where: { id: categoryId }, select: { id: true, isActive: true } });
  if (!category || !category.isActive) throw new AppError("Select a valid category");
}

async function statusForSubmission(intent: "draft" | "submit"): Promise<ProductStatus> {
  if (intent === "draft") return "DRAFT";
  const settings = await getSettings();
  return settings.autoApproveProducts ? "ACTIVE" : "PENDING_REVIEW";
}

function productData(input: ProductInput, specs: SpecValues) {
  return {
    name: input.name,
    categoryId: input.categoryId,
    brandId: input.brandId ?? null,
    shortDescription: input.shortDescription ?? null,
    description: input.description,
    priceKobo: input.price,
    compareAtKobo: input.compareAtPrice ?? null,
    stockQty: input.stockQty,
    lowStockThreshold: input.lowStockThreshold,
    sku: input.sku ?? null,
    condition: input.condition,
    warrantyMonths: input.warrantyMonths,
    specs,
  };
}

export async function createProduct(
  vendor: { id: string; storeName: string },
  input: ProductInput,
  specs: SpecValues,
  imageUrls: string[],
) {
  await assertCategory(input.categoryId);
  const status = await statusForSubmission(input.intent);
  try {
    const product = await db.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          ...productData(input, specs),
          vendorId: vendor.id,
          slug: `${slugify(input.name)}-${randomSuffix(5)}`,
          status,
          images: { create: imageUrls.map((url, i) => ({ url, alt: input.name, sortOrder: i })) },
        },
      });
      if (status === "PENDING_REVIEW") {
        await notifyAdmins(tx, {
          type: "product.review",
          title: "Product awaiting review",
          body: `${vendor.storeName} submitted "${input.name}".`,
          link: `/admin/products?status=PENDING_REVIEW`,
        });
      }
      return product;
    });
    return product;
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") throw new AppError("You already have a product with this SKU");
    throw error;
  }
}

async function getOwnedProduct(vendorId: string, productId: string) {
  const product = await db.product.findFirst({ where: { id: productId, vendorId } });
  if (!product) throw new NotFoundError("Product");
  return product;
}

export async function updateProduct(
  vendor: { id: string; storeName: string },
  productId: string,
  input: ProductInput,
  specs: SpecValues,
  newImageUrls: string[],
  removeImageIds: string[],
) {
  const existing = await getOwnedProduct(vendor.id, productId);
  await assertCategory(input.categoryId);

  // Approved products stay live after edits; drafts/rejected products are (re)submitted for review.
  let status: ProductStatus = existing.status;
  if (input.intent === "draft" && existing.status !== "ACTIVE") status = "DRAFT";
  if (input.intent === "submit" && ["DRAFT", "REJECTED", "ARCHIVED"].includes(existing.status)) {
    status = await statusForSubmission("submit");
  }

  try {
    return await db.$transaction(async (tx) => {
      if (removeImageIds.length) {
        await tx.productImage.deleteMany({ where: { id: { in: removeImageIds }, productId } });
      }
      const maxSort = await tx.productImage.aggregate({ where: { productId }, _max: { sortOrder: true } });
      const start = (maxSort._max.sortOrder ?? -1) + 1;
      const product = await tx.product.update({
        where: { id: productId },
        data: {
          ...productData(input, specs),
          status,
          statusReason: status === existing.status ? existing.statusReason : null,
          images: { create: newImageUrls.map((url, i) => ({ url, alt: input.name, sortOrder: start + i })) },
        },
      });
      if (status === "PENDING_REVIEW" && existing.status !== "PENDING_REVIEW") {
        await notifyAdmins(tx, {
          type: "product.review",
          title: "Product awaiting review",
          body: `${vendor.storeName} submitted "${input.name}".`,
          link: `/admin/products?status=PENDING_REVIEW`,
        });
      }
      return product;
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") throw new AppError("You already have a product with this SKU");
    throw error;
  }
}

export async function updateStock(vendorId: string, productId: string, stockQty: number) {
  await getOwnedProduct(vendorId, productId);
  return db.product.update({ where: { id: productId }, data: { stockQty } });
}

export async function archiveProduct(vendorId: string, productId: string) {
  await getOwnedProduct(vendorId, productId);
  return db.product.update({ where: { id: productId }, data: { status: "ARCHIVED", isFeatured: false } });
}

export async function deleteProduct(vendorId: string, productId: string) {
  await getOwnedProduct(vendorId, productId);
  const sold = await db.orderItem.count({ where: { productId } });
  if (sold > 0) throw new AppError("Products with orders cannot be deleted. Archive it instead.");
  await db.product.delete({ where: { id: productId } });
}

export async function listVendorProducts(
  vendorId: string,
  {
    status,
    q,
    lowStock,
    page = 1,
    pageSize = 20,
    orderBy,
  }: {
    status?: ProductStatus;
    q?: string;
    lowStock?: boolean;
    page?: number;
    pageSize?: number;
    orderBy?: Prisma.ProductOrderByWithRelationInput;
  },
) {
  const where: Prisma.ProductWhereInput = {
    vendorId,
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } : {}),
  };
  if (lowStock) {
    // stockQty <= lowStockThreshold (column-to-column comparison)
    const ids = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM product WHERE "vendorId" = ${vendorId} AND status <> 'ARCHIVED' AND "stockQty" <= "lowStockThreshold"`;
    where.id = { in: ids.map((r) => r.id) };
  }
  const [rows, total, counts] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: orderBy ?? { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" } },
        category: { select: { name: true } },
      },
    }),
    db.product.count({ where }),
    db.product.groupBy({ by: ["status"], where: { vendorId }, _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page,
    pageSize,
    statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<ProductStatus, number>>,
  };
}

export async function getVendorProduct(vendorId: string, productId: string) {
  return db.product.findFirst({
    where: { id: productId, vendorId },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });
}

export async function countLowStock(vendorId: string) {
  const [row] = await db.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*)::bigint AS count FROM product
    WHERE "vendorId" = ${vendorId} AND status = 'ACTIVE' AND "stockQty" <= "lowStockThreshold"`;
  return Number(row?.count ?? 0);
}

// ---------------------------------------------------------------------------
// Admin moderation
// ---------------------------------------------------------------------------

export async function moderateProduct(
  adminId: string,
  productId: string,
  decision: "approve" | "reject",
  reason?: string,
) {
  await db.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId }, include: { vendor: true } });
    if (!product) throw new NotFoundError("Product");
    if (decision === "reject" && !reason) throw new AppError("A reason is required");
    // approve: a submission (or a previously rejected one); reject: a submission or a live listing (take-down)
    const allowedFrom: ProductStatus[] = decision === "approve" ? ["PENDING_REVIEW", "REJECTED"] : ["PENDING_REVIEW", "ACTIVE"];
    if (!allowedFrom.includes(product.status)) {
      throw new AppError(`A ${product.status.toLowerCase().replace("_", " ")} product cannot be ${decision === "approve" ? "approved" : "rejected"}`);
    }
    const status: ProductStatus = decision === "approve" ? "ACTIVE" : "REJECTED";
    await tx.product.update({
      where: { id: productId },
      data: { status, statusReason: decision === "reject" ? reason : null, ...(decision === "reject" ? { isFeatured: false } : {}) },
    });
    await audit(tx, {
      actorId: adminId,
      action: `product.${decision}`,
      entityType: "Product",
      entityId: productId,
      metadata: reason ? { reason } : undefined,
    });
    await notify(tx, {
      userId: product.vendor.userId,
      type: `product.${decision}`,
      title: decision === "approve" ? "Product approved" : "Product rejected",
      body:
        decision === "approve"
          ? `"${product.name}" is now live on Agatesedge.`
          : `"${product.name}" was rejected: ${reason}`,
      link: `/vendor/products/${product.id}`,
    });
  });
}

export async function setFeatured(adminId: string, productId: string, featured: boolean) {
  await db.$transaction(async (tx) => {
    await tx.product.update({ where: { id: productId }, data: { isFeatured: featured } });
    await audit(tx, { actorId: adminId, action: featured ? "product.feature" : "product.unfeature", entityType: "Product", entityId: productId });
  });
}

export async function listProductsForAdmin({
  status,
  q,
  page = 1,
  pageSize = 20,
  orderBy,
}: {
  status?: ProductStatus;
  q?: string;
  page?: number;
  pageSize?: number;
  orderBy?: Prisma.ProductOrderByWithRelationInput;
}) {
  const where: Prisma.ProductWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { vendor: { storeName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: orderBy ?? [{ updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        images: { take: 1, orderBy: { sortOrder: "asc" } },
        vendor: { select: { storeName: true, slug: true } },
        category: { select: { name: true } },
      },
    }),
    db.product.count({ where }),
    db.product.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page,
    pageSize,
    statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<ProductStatus, number>>,
  };
}

/** Full product record (images, vendor, category spec template, brand, counts) for the admin moderation view. */
export async function getProductForAdmin(productId: string) {
  return db.product.findUnique({
    where: { id: productId },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      vendor: { select: { id: true, storeName: true, slug: true, status: true, businessEmail: true } },
      category: {
        select: { id: true, name: true, slug: true, specTemplate: true, parent: { select: { id: true, name: true } } },
      },
      brand: { select: { id: true, name: true } },
      _count: { select: { orderItems: true, reviews: true, wishlist: true } },
    },
  });
}
