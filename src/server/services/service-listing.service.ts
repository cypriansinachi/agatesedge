import { db, type Prisma } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { randomSuffix, slugify } from "@/lib/format";
import type { ServiceInput } from "@/lib/validators/service";
import { OPEN_SERVICE_STATUSES } from "../domain/service-request";
import { audit } from "./audit.service";
import { notify } from "./notification.service";

/** Services customers can see: active, from an approved provider. */
export const publicServiceWhere: Prisma.ServiceWhereInput = { status: "ACTIVE", vendor: { status: "APPROVED" } };

const providerCardSelect = {
  id: true,
  storeName: true,
  slug: true,
  logoUrl: true,
  city: true,
  state: true,
  yearsExperience: true,
} satisfies Prisma.VendorProfileSelect;

// ------------------------------------------------------------ storefront

export async function listPublicServices({
  category,
  state,
  q,
  page = 1,
  pageSize = 12,
}: {
  category?: string;
  state?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const where: Prisma.ServiceWhereInput = {
    ...publicServiceWhere,
    ...(category ? { category } : {}),
    ...(state ? { areas: { has: state } } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { vendor: { storeName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.service.findMany({
      where,
      orderBy: [{ jobsCompleted: "desc" }, { ratingAvg: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { vendor: { select: providerCardSelect } },
    }),
    db.service.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export type PublicServiceCard = Awaited<ReturnType<typeof listPublicServices>>["rows"][number];

export async function serviceCategoryCounts() {
  const groups = await db.service.groupBy({ by: ["category"], where: publicServiceWhere, _count: { _all: true } });
  return Object.fromEntries(groups.map((g) => [g.category, g._count._all])) as Record<string, number>;
}

export async function getPublicService(slug: string) {
  const service = await db.service.findFirst({
    where: { ...publicServiceWhere, slug },
    include: {
      vendor: {
        select: {
          ...providerCardSelect,
          description: true,
          qualifications: true,
          createdAt: true,
          userId: true,
        },
      },
      reviews: {
        where: { isHidden: false },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { name: true } } },
      },
    },
  });
  if (!service) return null;
  const [otherServices, providerStats] = await Promise.all([
    db.service.findMany({
      where: { ...publicServiceWhere, vendorId: service.vendorId, id: { not: service.id } },
      orderBy: { jobsCompleted: "desc" },
      take: 4,
      include: { vendor: { select: providerCardSelect } },
    }),
    providerServiceStats(service.vendorId),
  ]);
  return { ...service, otherServices, providerStats };
}

export async function providerServiceStats(vendorId: string) {
  const [jobs, rating] = await Promise.all([
    db.serviceRequest.count({ where: { vendorId, status: "COMPLETED" } }),
    db.serviceReview.aggregate({
      where: { isHidden: false, service: { vendorId } },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);
  return { jobsCompleted: jobs, ratingAvg: rating._avg.rating ?? 0, ratingCount: rating._count._all };
}

/** Active services on a provider's public profile (store page). */
export function listProviderServices(vendorId: string) {
  return db.service.findMany({
    where: { ...publicServiceWhere, vendorId },
    orderBy: [{ jobsCompleted: "desc" }, { createdAt: "desc" }],
    include: { vendor: { select: providerCardSelect } },
  });
}

export function listFeaturedServices(take = 4) {
  return db.service.findMany({
    where: publicServiceWhere,
    orderBy: [{ jobsCompleted: "desc" }, { ratingAvg: "desc" }],
    take,
    include: { vendor: { select: providerCardSelect } },
  });
}

// ---------------------------------------------------------------- vendor

async function uniqueServiceSlug(title: string, excludeId?: string) {
  const base = slugify(title) || "service";
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${randomSuffix(4)}`;
    const taken = await db.service.findFirst({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } });
    if (!taken) return slug;
  }
  throw new AppError("Could not create a unique link for this service. Try a different title.");
}

function serviceData(input: ServiceInput) {
  return {
    title: input.title,
    category: input.category,
    summary: input.summary,
    description: input.description,
    priceType: input.priceType,
    priceKobo: input.priceType === "QUOTE" ? null : (input.price ?? null),
    priceUnit: input.priceType === "QUOTE" ? null : (input.priceUnit ?? null),
    duration: input.duration ?? null,
    areas: input.areas,
  };
}

export async function createService(vendorId: string, input: ServiceInput) {
  return db.service.create({ data: { vendorId, slug: await uniqueServiceSlug(input.title), ...serviceData(input) } });
}

export async function updateService(vendorId: string, serviceId: string, input: ServiceInput) {
  const current = await db.service.findFirst({ where: { id: serviceId, vendorId } });
  if (!current) throw new NotFoundError("Service");
  const slug = current.title === input.title ? current.slug : await uniqueServiceSlug(input.title, serviceId);
  return db.service.update({ where: { id: serviceId }, data: { slug, ...serviceData(input) } });
}

/** Providers can pause and resume their own services, but not undo an admin suspension. */
export async function setServicePaused(vendorId: string, serviceId: string, paused: boolean) {
  const current = await db.service.findFirst({ where: { id: serviceId, vendorId }, select: { status: true } });
  if (!current) throw new NotFoundError("Service");
  if (current.status === "SUSPENDED") throw new AppError("This service was suspended by Agatesedge. Contact support to restore it.");
  await db.service.update({ where: { id: serviceId }, data: { status: paused ? "PAUSED" : "ACTIVE" } });
}

/** Deleting is only possible before any customer has requested the service; otherwise pause it. */
export async function deleteService(vendorId: string, serviceId: string) {
  const current = await db.service.findFirst({ where: { id: serviceId, vendorId }, include: { _count: { select: { requests: true } } } });
  if (!current) throw new NotFoundError("Service");
  if (current._count.requests > 0) throw new AppError("Customers have requested this service, so it can't be deleted. Pause it instead.");
  await db.service.delete({ where: { id: serviceId } });
}

export async function listVendorServices(vendorId: string) {
  const services = await db.service.findMany({
    where: { vendorId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { _count: { select: { requests: { where: { status: { in: OPEN_SERVICE_STATUSES } } } } } },
  });
  return services.map(({ _count, ...s }) => ({ ...s, openRequests: _count.requests }));
}

export function getVendorService(vendorId: string, serviceId: string) {
  return db.service.findFirst({ where: { id: serviceId, vendorId } });
}

// ----------------------------------------------------------------- admin

export async function listAdminServices({
  status,
  q,
  page = 1,
  pageSize = 20,
}: {
  status?: "ACTIVE" | "PAUSED" | "SUSPENDED";
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const where: Prisma.ServiceWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { vendor: { storeName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, statusGroups] = await Promise.all([
    db.service.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        vendor: { select: { storeName: true, slug: true } },
        _count: { select: { requests: true } },
      },
    }),
    db.service.count({ where }),
    db.service.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const statusCounts = Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all])) as Record<string, number>;
  return { rows, total, statusCounts };
}

export async function suspendService(adminId: string, serviceId: string, reason: string) {
  await db.$transaction(async (tx) => {
    const service = await tx.service.findUnique({ where: { id: serviceId }, include: { vendor: { select: { userId: true } } } });
    if (!service) throw new NotFoundError("Service");
    await tx.service.update({ where: { id: serviceId }, data: { status: "SUSPENDED", statusReason: reason } });
    await audit(tx, { actorId: adminId, action: "service.suspend", entityType: "Service", entityId: serviceId, metadata: { reason } });
    await notify(tx, {
      userId: service.vendor.userId,
      type: "service.suspended",
      title: "Service suspended",
      body: `"${service.title}" was hidden from customers: ${reason}`,
      link: "/vendor/services",
    });
  });
}

export async function reinstateService(adminId: string, serviceId: string) {
  await db.$transaction(async (tx) => {
    const service = await tx.service.findUnique({ where: { id: serviceId }, include: { vendor: { select: { userId: true } } } });
    if (!service) throw new NotFoundError("Service");
    if (service.status !== "SUSPENDED") throw new AppError("Only suspended services can be reinstated");
    await tx.service.update({ where: { id: serviceId }, data: { status: "ACTIVE", statusReason: null } });
    await audit(tx, { actorId: adminId, action: "service.reinstate", entityType: "Service", entityId: serviceId });
    await notify(tx, {
      userId: service.vendor.userId,
      type: "service.reinstated",
      title: "Service restored",
      body: `"${service.title}" is visible to customers again.`,
      link: "/vendor/services",
    });
  });
}
