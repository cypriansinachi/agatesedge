/**
 * Admin-only management: users, categories and brands.
 */
import { db, type Prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { slugify } from "@/lib/format";
import type { Role } from "@/lib/rbac";
import { parseSpecTemplate } from "../domain/specs";
import { audit } from "./audit.service";

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export async function listUsers({
  q,
  role,
  page = 1,
  pageSize = 20,
  orderBy,
}: {
  q?: string;
  role?: Role;
  page?: number;
  pageSize?: number;
  orderBy?: Prisma.UserOrderByWithRelationInput;
}) {
  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: orderBy ?? { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        banned: true,
        banReason: true,
        createdAt: true,
        vendorProfile: { select: { storeName: true, status: true } },
        _count: { select: { orders: true } },
      },
    }),
    db.user.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export async function setUserBanned(adminId: string, userId: string, banned: boolean, reason?: string) {
  if (adminId === userId) throw new AppError("You cannot ban yourself");
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError("User");
    if (user.role === "admin") throw new AppError("Administrators cannot be banned");
    await tx.user.update({
      where: { id: userId },
      data: { banned, banReason: banned ? reason ?? "Violation of marketplace policy" : null, banExpires: null },
    });
    // Revoke all sessions so the ban takes effect immediately, and take the
    // user's store offline (an admin must reinstate it explicitly later).
    if (banned) {
      await tx.session.deleteMany({ where: { userId } });
      await tx.vendorProfile.updateMany({
        where: { userId, status: "APPROVED" },
        data: { status: "SUSPENDED", statusReason: `Owner account banned: ${reason ?? "policy violation"}` },
      });
    }
    await audit(tx, { actorId: adminId, action: banned ? "user.ban" : "user.unban", entityType: "User", entityId: userId, metadata: reason ? { reason } : undefined });
  });
}

export async function setUserRole(adminId: string, userId: string, role: Role) {
  if (adminId === userId) throw new AppError("You cannot change your own role");
  await db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, include: { vendorProfile: true } });
    if (!user) throw new NotFoundError("User");
    if (role === "vendor" && user.vendorProfile?.status !== "APPROVED") {
      throw new AppError("Only users with an approved store can be vendors. Approve their application instead.");
    }
    await tx.user.update({ where: { id: userId }, data: { role } });
    await audit(tx, { actorId: adminId, action: "user.role", entityType: "User", entityId: userId, metadata: { from: user.role, to: role } });
  });
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export interface CategoryInput {
  name: string;
  description?: string;
  icon?: string;
  parentId?: string;
  sortOrder: number;
  isActive: boolean;
  specTemplate?: string;
}

function parseTemplateJson(raw?: string) {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    const fields = parseSpecTemplate(parsed);
    if (!Array.isArray(parsed) || fields.length !== parsed.length) throw new Error();
    return fields;
  } catch {
    throw new AppError('Spec template must be a JSON array like [{"key":"ram","label":"RAM","type":"text"}]');
  }
}

export async function saveCategory(adminId: string, input: CategoryInput, categoryId?: string) {
  const specTemplate = parseTemplateJson(input.specTemplate);
  if (categoryId && input.parentId === categoryId) throw new AppError("A category cannot be its own parent");
  if (input.parentId) {
    const parent = await db.category.findUnique({ where: { id: input.parentId } });
    if (!parent) throw new AppError("Parent category not found");
    if (parent.parentId) throw new AppError("Categories can only be nested two levels deep");
  }
  const data = {
    name: input.name,
    description: input.description ?? null,
    icon: input.icon ?? null,
    parentId: input.parentId ?? null,
    sortOrder: input.sortOrder,
    isActive: input.isActive,
    ...(specTemplate !== undefined ? { specTemplate: specTemplate as unknown as Prisma.InputJsonValue } : {}),
  };
  try {
    return await db.$transaction(async (tx) => {
      const category = categoryId
        ? await tx.category.update({ where: { id: categoryId }, data })
        : await tx.category.create({ data: { ...data, slug: slugify(input.name) } });
      await audit(tx, { actorId: adminId, action: categoryId ? "category.update" : "category.create", entityType: "Category", entityId: category.id });
      return category;
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") throw new AppError("A category with this name already exists");
    throw error;
  }
}

export async function deleteCategory(adminId: string, categoryId: string) {
  const [products, children] = await Promise.all([
    db.product.count({ where: { categoryId } }),
    db.category.count({ where: { parentId: categoryId } }),
  ]);
  if (products > 0) throw new AppError("This category has products. Deactivate it instead.");
  if (children > 0) throw new AppError("Delete or move the sub-categories first.");
  await db.$transaction(async (tx) => {
    await tx.category.delete({ where: { id: categoryId } });
    await audit(tx, { actorId: adminId, action: "category.delete", entityType: "Category", entityId: categoryId });
  });
}

export async function listCategoriesForAdmin() {
  return db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } }, parent: { select: { name: true } } },
  });
}

// ---------------------------------------------------------------------------
// Brands
// ---------------------------------------------------------------------------

export async function saveBrand(adminId: string, name: string, brandId?: string) {
  try {
    return await db.$transaction(async (tx) => {
      const brand = brandId
        ? await tx.brand.update({ where: { id: brandId }, data: { name, slug: slugify(name) } })
        : await tx.brand.create({ data: { name, slug: slugify(name) } });
      await audit(tx, { actorId: adminId, action: brandId ? "brand.update" : "brand.create", entityType: "Brand", entityId: brand.id });
      return brand;
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") throw new AppError("A brand with this name already exists");
    throw error;
  }
}

export async function deleteBrand(adminId: string, brandId: string) {
  await db.$transaction(async (tx) => {
    await tx.brand.delete({ where: { id: brandId } });
    await audit(tx, { actorId: adminId, action: "brand.delete", entityType: "Brand", entityId: brandId });
  });
}

export async function listBrandsForAdmin() {
  return db.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
}
