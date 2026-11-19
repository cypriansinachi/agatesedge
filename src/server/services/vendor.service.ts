/**
 * Vendor onboarding and administration.
 */
import { db, type Prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { getGateway } from "@/lib/flutterwave";
import { randomSuffix, slugify } from "@/lib/format";
import type { VendorStatus } from "@/generated/prisma/enums";
import type { StoreSettingsInput, VendorApplicationInput } from "@/lib/validators/vendor";
import { audit } from "./audit.service";
import { emailUser, notify, notifyAdmins } from "./notification.service";

async function uniqueStoreSlug(storeName: string, excludeVendorId?: string) {
  const base = slugify(storeName) || "store";
  let slug = base;
  for (let i = 0; i < 5; i++) {
    const clash = await db.vendorProfile.findFirst({
      where: { slug, ...(excludeVendorId ? { id: { not: excludeVendorId } } : {}) },
      select: { id: true },
    });
    if (!clash) return slug;
    slug = `${base}-${randomSuffix(4)}`;
  }
  return `${base}-${randomSuffix(8)}`;
}

/** Looks up the account name for a bank account (Flutterwave account resolve). */
export async function resolveBankAccount(accountNumber: string, bankCode: string) {
  const gateway = getGateway();
  const banks = await gateway.listBanks();
  const bank = banks.find((b) => b.code === bankCode);
  if (!bank) throw new AppError("Select a valid bank");
  try {
    const { accountName } = await gateway.resolveAccount(accountNumber, bankCode);
    return { accountName, bankName: bank.name };
  } catch (error) {
    if (error instanceof AppError && error.code !== "GATEWAY_ERROR") throw error;
    throw new AppError("We could not verify this bank account. Check the number and bank.");
  }
}

export async function applyAsVendor(user: { id: string; role: string }, input: VendorApplicationInput) {
  if (user.role === "admin") throw new AppError("Administrators cannot open a store");
  const existing = await db.vendorProfile.findUnique({ where: { userId: user.id } });
  if (existing && existing.status !== "REJECTED") {
    throw new AppError("You have already applied to sell on Agatesedge");
  }

  const { accountName, bankName } = await resolveBankAccount(input.accountNumber, input.bankCode);
  const slug = await uniqueStoreSlug(input.storeName, existing?.id);

  const data = {
    storeName: input.storeName,
    slug,
    description: input.description,
    phone: input.phone,
    businessEmail: input.businessEmail,
    address: input.address,
    city: input.city,
    state: input.state,
    businessRegNo: input.businessRegNo,
    bankCode: input.bankCode,
    bankName,
    accountNumber: input.accountNumber,
    accountName,
    status: "PENDING" as const,
    statusReason: null,
  };

  return db.$transaction(async (tx) => {
    const profile = existing
      ? await tx.vendorProfile.update({ where: { id: existing.id }, data })
      : await tx.vendorProfile.create({ data: { ...data, userId: user.id } });
    await notifyAdmins(tx, {
      type: "vendor.applied",
      title: "New vendor application",
      body: `${input.storeName} applied to sell on Agatesedge.`,
      link: `/admin/vendors/${profile.id}`,
    });
    return profile;
  });
}

async function setVendorStatus(
  adminId: string,
  vendorId: string,
  next: VendorStatus,
  opts: { allowedFrom: VendorStatus[]; reason?: string; action: string },
) {
  const vendor = await db.$transaction(async (tx) => {
    const vendor = await tx.vendorProfile.findUnique({ where: { id: vendorId }, include: { user: true } });
    if (!vendor) throw new NotFoundError("Vendor");
    if (!opts.allowedFrom.includes(vendor.status)) {
      throw new AppError(`Cannot change a ${vendor.status.toLowerCase()} vendor to ${next.toLowerCase()}`);
    }
    await tx.vendorProfile.update({
      where: { id: vendorId },
      data: {
        status: next,
        statusReason: opts.reason ?? null,
        ...(next === "APPROVED" && !vendor.approvedAt ? { approvedAt: new Date() } : {}),
      },
    });
    if (next === "APPROVED" && vendor.user.role !== "admin") {
      await tx.user.update({ where: { id: vendor.userId }, data: { role: "vendor" } });
    }
    await audit(tx, {
      actorId: adminId,
      action: opts.action,
      entityType: "VendorProfile",
      entityId: vendorId,
      metadata: { from: vendor.status, to: next, reason: opts.reason },
    });
    const messages: Record<string, { title: string; body: string }> = {
      APPROVED: { title: "Your store is approved 🎉", body: "You can now list products and start selling." },
      REJECTED: { title: "Vendor application update", body: `Your application was not approved: ${opts.reason}` },
      SUSPENDED: { title: "Store suspended", body: `Your store has been suspended: ${opts.reason}` },
    };
    const msg = messages[next];
    if (msg) {
      await notify(tx, {
        userId: vendor.userId,
        type: `vendor.${next.toLowerCase()}`,
        ...msg,
        link: next === "APPROVED" ? "/vendor" : "/sell",
      });
    }
    return { ...vendor, message: msg };
  });
  if (vendor.message) {
    emailUser(vendor.businessEmail, vendor.message.title, {
      heading: vendor.message.title,
      body: vendor.message.body,
      ctaLabel: next === "APPROVED" ? "Open vendor dashboard" : "View status",
      ctaHref: next === "APPROVED" ? "/vendor" : "/sell",
    });
  }
}

export const approveVendor = (adminId: string, vendorId: string) =>
  setVendorStatus(adminId, vendorId, "APPROVED", { allowedFrom: ["PENDING", "SUSPENDED"], action: "vendor.approve" });

export const rejectVendor = (adminId: string, vendorId: string, reason: string) =>
  setVendorStatus(adminId, vendorId, "REJECTED", { allowedFrom: ["PENDING"], reason, action: "vendor.reject" });

export const suspendVendor = (adminId: string, vendorId: string, reason: string) =>
  setVendorStatus(adminId, vendorId, "SUSPENDED", { allowedFrom: ["APPROVED"], reason, action: "vendor.suspend" });

export async function setVendorCommission(adminId: string, vendorId: string, commissionBps: number | null) {
  await db.$transaction(async (tx) => {
    const vendor = await tx.vendorProfile.update({ where: { id: vendorId }, data: { commissionBps } });
    await audit(tx, {
      actorId: adminId,
      action: "vendor.commission",
      entityType: "VendorProfile",
      entityId: vendor.id,
      metadata: { commissionBps },
    });
  });
}

export async function updateStoreSettings(vendorId: string, input: StoreSettingsInput, logoUrl?: string) {
  const slug = await uniqueStoreSlug(input.storeName, vendorId);
  const current = await db.vendorProfile.findUniqueOrThrow({ where: { id: vendorId } });
  return db.vendorProfile.update({
    where: { id: vendorId },
    data: {
      ...input,
      slug: current.storeName === input.storeName ? current.slug : slug,
      ...(logoUrl ? { logoUrl } : {}),
    },
  });
}

export async function updateBankDetails(vendorId: string, input: { bankCode: string; accountNumber: string }) {
  const { accountName, bankName } = await resolveBankAccount(input.accountNumber, input.bankCode);
  return db.vendorProfile.update({
    where: { id: vendorId },
    data: { bankCode: input.bankCode, accountNumber: input.accountNumber, accountName, bankName },
  });
}

export async function listVendors({
  status,
  q,
  page = 1,
  pageSize = 20,
  orderBy,
}: {
  status?: VendorStatus;
  q?: string;
  page?: number;
  pageSize?: number;
  orderBy?: Prisma.VendorProfileOrderByWithRelationInput;
}) {
  const where: Prisma.VendorProfileWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { storeName: { contains: q, mode: "insensitive" } },
            { businessEmail: { contains: q, mode: "insensitive" } },
            { user: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.vendorProfile.findMany({
      where,
      orderBy: orderBy ?? [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { name: true, email: true } }, _count: { select: { products: true } } },
    }),
    db.vendorProfile.count({ where }),
    db.vendorProfile.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page,
    pageSize,
    statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<VendorStatus, number>>,
  };
}

export async function getVendorForAdmin(vendorId: string) {
  return db.vendorProfile.findUnique({
    where: { id: vendorId },
    include: {
      user: { select: { id: true, name: true, email: true, createdAt: true } },
      _count: { select: { products: true, vendorOrders: true } },
    },
  });
}
