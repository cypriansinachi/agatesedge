import { db, type Prisma, type Tx } from "@/lib/db";
import { AppError, ForbiddenError, NotFoundError } from "@/lib/errors";
import { audit } from "./audit.service";
import { notify } from "./notification.service";

async function refreshProductRating(tx: Tx, productId: string) {
  const agg = await tx.review.aggregate({
    where: { productId, isHidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await tx.product.update({
    where: { id: productId },
    data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count._all },
  });
}

/** Customers may review an item only after its shipment is delivered, once per item. */
export async function createReview(
  userId: string,
  input: { orderItemId: string; rating: number; title?: string; comment: string },
) {
  await db.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({
      where: { id: input.orderItemId },
      include: {
        review: true,
        vendorOrder: { select: { status: true, vendor: { select: { userId: true } }, order: { select: { userId: true } } } },
      },
    });
    if (!item) throw new NotFoundError("Order item");
    if (item.vendorOrder.order.userId !== userId) throw new ForbiddenError();
    if (item.vendorOrder.status !== "DELIVERED") throw new AppError("You can review items after they are delivered");
    if (item.review) throw new AppError("You have already reviewed this item");
    if (!item.productId) throw new AppError("This product is no longer available");

    await tx.review.create({
      data: {
        productId: item.productId,
        userId,
        orderItemId: item.id,
        rating: input.rating,
        title: input.title,
        comment: input.comment,
      },
    });
    await refreshProductRating(tx, item.productId);
    await notify(tx, {
      userId: item.vendorOrder.vendor.userId,
      type: "review.new",
      title: `New ${input.rating}★ review`,
      body: `A customer reviewed "${item.productName}".`,
      link: "/vendor/reviews",
    });
  });
}

export async function replyToReview(vendorId: string, reviewId: string, reply: string) {
  const review = await db.review.findUnique({ where: { id: reviewId }, include: { product: { select: { vendorId: true } } } });
  if (!review) throw new NotFoundError("Review");
  if (review.product.vendorId !== vendorId) throw new ForbiddenError();
  await db.review.update({ where: { id: reviewId }, data: { vendorReply: reply.trim() || null } });
}

export async function setReviewHidden(adminId: string, reviewId: string, hidden: boolean) {
  await db.$transaction(async (tx) => {
    const review = await tx.review.update({ where: { id: reviewId }, data: { isHidden: hidden } });
    await refreshProductRating(tx, review.productId);
    await audit(tx, { actorId: adminId, action: hidden ? "review.hide" : "review.unhide", entityType: "Review", entityId: reviewId });
  });
}

export async function listVendorReviews(
  vendorId: string,
  page = 1,
  pageSize = 20,
  { rating, q, orderBy }: { rating?: number; q?: string; orderBy?: Prisma.ReviewOrderByWithRelationInput } = {},
) {
  const where: Prisma.ReviewWhereInput = {
    product: { vendorId, ...(q ? { name: { contains: q, mode: "insensitive" } } : {}) },
    ...(rating ? { rating } : {}),
  };
  const [rows, total] = await Promise.all([
    db.review.findMany({
      where,
      orderBy: orderBy ?? { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { name: true } }, product: { select: { name: true, slug: true } } },
    }),
    db.review.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export async function listAllReviews(
  page = 1,
  pageSize = 20,
  { q, rating, hidden, orderBy }: { q?: string; rating?: number; hidden?: boolean; orderBy?: Prisma.ReviewOrderByWithRelationInput } = {},
) {
  const where: Prisma.ReviewWhereInput = {
    ...(rating ? { rating } : {}),
    ...(hidden === undefined ? {} : { isHidden: hidden }),
    ...(q
      ? {
          OR: [
            { comment: { contains: q, mode: "insensitive" } },
            { product: { name: { contains: q, mode: "insensitive" } } },
            { user: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.review.findMany({
      where,
      orderBy: orderBy ?? { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { name: true, email: true } },
        product: { select: { name: true, slug: true, vendor: { select: { storeName: true } } } },
      },
    }),
    db.review.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}
