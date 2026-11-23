import { format } from "date-fns";
import { db, type Prisma, type Tx } from "@/lib/db";
import { AppError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { formatDate, randomSuffix } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import type { QuoteInput, ServiceRequestInput } from "@/lib/validators/service";
import type { ServiceRequestStatus } from "@/generated/prisma/enums";
import { isOpen, nextServiceStatus, type ServiceParty, type ServiceRequestAction } from "../domain/service-request";
import { emailUser, notify } from "./notification.service";

/** Who is acting on a request: the customer who made it, or the provider's store. */
export type RequestActor = { party: "customer"; userId: string } | { party: "provider"; userId: string; vendorId: string };

export function generateServiceReference(date = new Date()) {
  return `SR-${format(date, "yyMMdd")}-${randomSuffix(4).toUpperCase()}`;
}

const requestInclude = {
  service: { select: { id: true, title: true, slug: true, category: true, priceType: true, priceKobo: true, priceUnit: true } },
  vendor: { select: { id: true, userId: true, storeName: true, slug: true, logoUrl: true, phone: true, businessEmail: true, city: true, state: true } },
  customer: { select: { id: true, name: true, email: true } },
  messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, name: true } } } },
  review: true,
} satisfies Prisma.ServiceRequestInclude;

export type ServiceRequestDetail = Prisma.ServiceRequestGetPayload<{ include: typeof requestInclude }>;

// ----------------------------------------------------------------- create

export async function createServiceRequest(customer: { id: string; name: string }, input: ServiceRequestInput) {
  const service = await db.service.findFirst({
    where: { id: input.serviceId, status: "ACTIVE", vendor: { status: "APPROVED" } },
    include: { vendor: { select: { id: true, userId: true, storeName: true, businessEmail: true } } },
  });
  if (!service) throw new NotFoundError("Service");
  if (service.vendor.userId === customer.id) throw new AppError("You can't request your own service.");
  if (!service.areas.includes(input.state)) {
    throw new AppError(`${service.vendor.storeName} doesn't work in ${input.state}. Choose a provider who covers your state.`);
  }
  const open = await db.serviceRequest.findFirst({
    where: { serviceId: service.id, customerId: customer.id, status: { in: ["REQUESTED", "QUOTED", "ACCEPTED"] } },
    select: { reference: true },
  });
  if (open) throw new AppError(`You already have an open request for this service (${open.reference}).`);

  const request = await db.$transaction(async (tx) => {
    const created = await tx.serviceRequest.create({
      data: {
        reference: generateServiceReference(),
        serviceId: service.id,
        vendorId: service.vendor.id,
        customerId: customer.id,
        details: input.details,
        address: input.address,
        city: input.city,
        state: input.state,
        contactPhone: input.contactPhone,
        preferredDate: input.preferredDate ?? null,
      },
    });
    await notify(tx, {
      userId: service.vendor.userId,
      type: "service.requested",
      title: "New service request",
      body: `${customer.name} requested "${service.title}" in ${input.city}, ${input.state}.`,
      link: `/vendor/service-requests/${created.id}`,
    });
    return created;
  });
  emailUser(service.vendor.businessEmail, `New service request ${request.reference}`, {
    heading: "You have a new service request",
    body: `${customer.name} requested "${service.title}" in ${input.city}, ${input.state}. Reply with a quote or a question from your dashboard.`,
    ctaLabel: "View request",
    ctaHref: `/vendor/service-requests/${request.id}`,
  });
  return request;
}

// ------------------------------------------------------------------ reads

export async function getCustomerServiceRequest(userId: string, id: string) {
  return db.serviceRequest.findFirst({ where: { id, customerId: userId }, include: requestInclude });
}

export async function getVendorServiceRequest(vendorId: string, id: string) {
  return db.serviceRequest.findFirst({ where: { id, vendorId }, include: requestInclude });
}

export async function listCustomerServiceRequests(userId: string, page = 1, pageSize = 10) {
  const where = { customerId: userId };
  const [rows, total] = await Promise.all([
    db.serviceRequest.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        service: { select: { title: true, category: true } },
        vendor: { select: { storeName: true, logoUrl: true } },
        _count: { select: { messages: true } },
      },
    }),
    db.serviceRequest.count({ where }),
  ]);
  return { rows, total, pageSize };
}

export async function listVendorServiceRequests(
  vendorId: string,
  { status, q, page = 1, pageSize = 20 }: { status?: ServiceRequestStatus; q?: string; page?: number; pageSize?: number },
) {
  const where: Prisma.ServiceRequestWhereInput = {
    vendorId,
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" } },
            { customer: { name: { contains: q, mode: "insensitive" } } },
            { service: { title: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, groups] = await Promise.all([
    db.serviceRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { service: { select: { title: true } }, customer: { select: { name: true } } },
    }),
    db.serviceRequest.count({ where }),
    db.serviceRequest.groupBy({ by: ["status"], where: { vendorId }, _count: { _all: true } }),
  ]);
  const statusCounts = Object.fromEntries(groups.map((g) => [g.status, g._count._all])) as Partial<Record<ServiceRequestStatus, number>>;
  return { rows, total, statusCounts };
}

export function countNewServiceRequests(vendorId: string) {
  return db.serviceRequest.count({ where: { vendorId, status: "REQUESTED" } });
}

export async function listAdminServiceRequests({ status, page = 1, pageSize = 20 }: { status?: ServiceRequestStatus; page?: number; pageSize?: number }) {
  const where: Prisma.ServiceRequestWhereInput = status ? { status } : {};
  const [rows, total] = await Promise.all([
    db.serviceRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        service: { select: { title: true, slug: true } },
        vendor: { select: { storeName: true } },
        customer: { select: { name: true, email: true } },
      },
    }),
    db.serviceRequest.count({ where }),
  ]);
  return { rows, total };
}

// ------------------------------------------------------------ transitions

async function loadForActor(tx: Tx, requestId: string, actor: RequestActor) {
  const request = await tx.serviceRequest.findUnique({ where: { id: requestId }, include: requestInclude });
  if (!request) throw new NotFoundError("Service request");
  const allowed = actor.party === "customer" ? request.customerId === actor.userId : request.vendorId === actor.vendorId;
  if (!allowed) throw new ForbiddenError();
  return request;
}

/** Moves the request to its next status only if nobody else changed it first. */
async function transition(
  tx: Tx,
  request: ServiceRequestDetail,
  action: ServiceRequestAction,
  party: ServiceParty,
  data: Prisma.ServiceRequestUpdateManyMutationInput,
) {
  const status = nextServiceStatus(action, party, request.status);
  const claimed = await tx.serviceRequest.updateMany({ where: { id: request.id, status: request.status }, data: { ...data, status } });
  if (claimed.count === 0) throw new AppError("This request was updated in the meantime. Refresh and try again.");
  return status;
}

const customerLink = (id: string) => `/account/services/${id}`;
const providerLink = (id: string) => `/vendor/service-requests/${id}`;

export async function sendQuote(actor: Extract<RequestActor, { party: "provider" }>, input: QuoteInput) {
  const request = await db.$transaction(async (tx) => {
    const request = await loadForActor(tx, input.requestId, actor);
    const revised = request.status === "QUOTED";
    await transition(tx, request, "quote", "provider", {
      quoteKobo: input.amount,
      quoteNote: input.note,
      visitDate: input.visitDate ?? null,
      quotedAt: new Date(),
    });
    await tx.serviceMessage.create({
      data: {
        requestId: request.id,
        authorId: actor.userId,
        body: `${revised ? "Revised quote" : "Quote"}: ${formatNaira(input.amount)}${input.visitDate ? ` · proposed date ${formatDate(input.visitDate)}` : ""}\n${input.note}`,
      },
    });
    await notify(tx, {
      userId: request.customerId,
      type: "service.quoted",
      title: revised ? "Quote updated" : "You have a quote",
      body: `${request.vendor.storeName} quoted ${formatNaira(input.amount)} for "${request.service.title}".`,
      link: customerLink(request.id),
    });
    return request;
  });
  emailUser(request.customer.email, `Quote for ${request.service.title}`, {
    heading: `${request.vendor.storeName} sent you a quote`,
    body: `${formatNaira(input.amount)} for "${request.service.title}". ${input.note}`,
    ctaLabel: "Review the quote",
    ctaHref: customerLink(request.id),
  });
}

export async function acceptQuote(actor: Extract<RequestActor, { party: "customer" }>, requestId: string) {
  const request = await db.$transaction(async (tx) => {
    const request = await loadForActor(tx, requestId, actor);
    await transition(tx, request, "accept", "customer", { acceptedAt: new Date() });
    await notify(tx, {
      userId: request.vendor.userId,
      type: "service.accepted",
      title: "Quote accepted",
      body: `${request.customer.name} accepted your quote for "${request.service.title}" (${request.reference}).`,
      link: providerLink(request.id),
    });
    return request;
  });
  emailUser(request.vendor.businessEmail, `Quote accepted: ${request.reference}`, {
    heading: "Your quote was accepted",
    body: `${request.customer.name} accepted ${formatNaira(request.quoteKobo ?? 0)} for "${request.service.title}". Call them on ${request.contactPhone} to confirm the visit.`,
    ctaLabel: "View job",
    ctaHref: providerLink(request.id),
  });
}

export async function completeServiceRequest(actor: Extract<RequestActor, { party: "provider" }>, requestId: string) {
  const request = await db.$transaction(async (tx) => {
    const request = await loadForActor(tx, requestId, actor);
    await transition(tx, request, "complete", "provider", { completedAt: new Date() });
    await tx.service.update({ where: { id: request.serviceId }, data: { jobsCompleted: { increment: 1 } } });
    await notify(tx, {
      userId: request.customerId,
      type: "service.completed",
      title: "Job marked as completed",
      body: `${request.vendor.storeName} marked "${request.service.title}" as done. Tell others how it went.`,
      link: customerLink(request.id),
    });
    return request;
  });
  emailUser(request.customer.email, `Job completed: ${request.service.title}`, {
    heading: "Your job is complete",
    body: `${request.vendor.storeName} marked "${request.service.title}" as completed. A short review helps other customers choose.`,
    ctaLabel: "Leave a review",
    ctaHref: customerLink(request.id),
  });
}

/** The provider turns down a request, or the customer or provider cancels it. */
export async function closeServiceRequest(actor: RequestActor, requestId: string, reason: string) {
  const request = await db.$transaction(async (tx) => {
    const request = await loadForActor(tx, requestId, actor);
    const action: ServiceRequestAction = actor.party === "provider" && request.status !== "ACCEPTED" ? "decline" : "cancel";
    const status = await transition(tx, request, action, actor.party, { closedAt: new Date(), closedBy: actor.party, closeReason: reason });
    const toCustomer = actor.party === "provider";
    await notify(tx, {
      userId: toCustomer ? request.customerId : request.vendor.userId,
      type: `service.${status.toLowerCase()}`,
      title: status === "DECLINED" ? "Request declined" : "Request cancelled",
      body: toCustomer
        ? `${request.vendor.storeName} ${status === "DECLINED" ? "declined" : "cancelled"} "${request.service.title}": ${reason}`
        : `${request.customer.name} cancelled "${request.service.title}" (${request.reference}): ${reason}`,
      link: toCustomer ? customerLink(request.id) : providerLink(request.id),
    });
    return { ...request, status };
  });
  const toCustomer = actor.party === "provider";
  emailUser(toCustomer ? request.customer.email : request.vendor.businessEmail, `Service request ${request.reference} ${request.status.toLowerCase()}`, {
    heading: request.status === "DECLINED" ? "Your request was declined" : "A service request was cancelled",
    body: `"${request.service.title}": ${reason}`,
    ctaLabel: "View request",
    ctaHref: toCustomer ? customerLink(request.id) : providerLink(request.id),
  });
}

// ---------------------------------------------------------------- messages

export async function postServiceMessage(actor: RequestActor, requestId: string, body: string) {
  const request = await db.$transaction(async (tx) => {
    const request = await loadForActor(tx, requestId, actor);
    if (!isOpen(request.status) && request.status !== "COMPLETED") {
      throw new AppError("This request is closed, so new messages can't be sent.");
    }
    await tx.serviceMessage.create({ data: { requestId: request.id, authorId: actor.userId, body } });
    const toCustomer = actor.party === "provider";
    await notify(tx, {
      userId: toCustomer ? request.customerId : request.vendor.userId,
      type: "service.message",
      title: `New message from ${toCustomer ? request.vendor.storeName : request.customer.name}`,
      body: body.length > 120 ? `${body.slice(0, 117)}…` : body,
      link: toCustomer ? customerLink(request.id) : providerLink(request.id),
    });
    return request;
  });
  const toCustomer = actor.party === "provider";
  emailUser(toCustomer ? request.customer.email : request.vendor.businessEmail, `New message about ${request.reference}`, {
    heading: `${toCustomer ? request.vendor.storeName : request.customer.name} sent you a message`,
    body,
    ctaLabel: "Reply",
    ctaHref: toCustomer ? customerLink(request.id) : providerLink(request.id),
  });
}

// ----------------------------------------------------------------- reviews

export async function reviewServiceRequest(userId: string, input: { requestId: string; rating: number; comment: string }) {
  await db.$transaction(async (tx) => {
    const request = await loadForActor(tx, input.requestId, { party: "customer", userId });
    if (request.status !== "COMPLETED") throw new AppError("You can review a job once it is completed.");
    if (request.review) throw new AppError("You've already reviewed this job.");
    await tx.serviceReview.create({
      data: { requestId: request.id, serviceId: request.serviceId, userId, rating: input.rating, comment: input.comment },
    });
    const agg = await tx.serviceReview.aggregate({
      where: { serviceId: request.serviceId, isHidden: false },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await tx.service.update({
      where: { id: request.serviceId },
      data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count._all },
    });
    await notify(tx, {
      userId: request.vendor.userId,
      type: "service.reviewed",
      title: "New review",
      body: `${request.customer.name} rated "${request.service.title}" ${input.rating}/5.`,
      link: providerLink(request.id),
    });
  });
}
