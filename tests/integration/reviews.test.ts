/**
 * Verified-purchase reviews: only after delivery, once per purchased item,
 * and the product rating aggregate stays in sync.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ForbiddenError } from "@/lib/errors";
import { markDelivered, shipVendorOrder } from "@/server/services/order.service";
import { createReview, replyToReview, setReviewHidden } from "@/server/services/review.service";
import {
  checkout,
  createAdmin,
  createCustomer,
  createProduct,
  createVendor,
  customerActor,
  getOrder,
  payOrder,
  resetDb,
  setSettings,
  type User,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
  await setSettings({ holdDays: 0 });
});

async function setup() {
  const v = await createVendor({ storeName: "Lekki Tech Store" });
  const product = await createProduct({ vendorId: v.vendor.id, name: "JBL Flip 6", priceKobo: 9_500_000, stockQty: 10 });
  return { ...v, product };
}

/** Customer buys the product; optionally the shipment is delivered. Returns the order item. */
async function purchase(
  customer: User,
  ctx: Awaited<ReturnType<typeof setup>>,
  { deliver }: { deliver: boolean },
) {
  const placed = await checkout(customer, [{ productId: ctx.product.id, quantity: 1 }]);
  await payOrder(placed.orderId);
  const vo = (await getOrder(placed.orderId)).vendorOrders[0];
  if (deliver) {
    await shipVendorOrder(ctx.actor, { vendorOrderId: vo.id, carrier: "GIG", trackingNumber: "GIG-1" });
    await markDelivered(customerActor(customer), vo.id);
  }
  return vo.items[0];
}

const review = (orderItemId: string, rating: number) => ({
  orderItemId,
  rating,
  title: "Solid speaker",
  comment: "Loud, clear and the battery lasts all day.",
});

describe("product reviews", () => {
  it("a customer cannot review an item before it is delivered", async () => {
    const ctx = await setup();
    const customer = await createCustomer();
    const item = await purchase(customer, ctx, { deliver: false });

    await expect(createReview(customer.id, review(item.id, 5))).rejects.toThrow(
      "You can review items after they are delivered",
    );
    expect(await db.review.count()).toBe(0);
  });

  it("after delivery the customer can review once, and the product rating updates", async () => {
    const ctx = await setup();
    const customer = await createCustomer();
    const item = await purchase(customer, ctx, { deliver: true });

    await createReview(customer.id, review(item.id, 4));

    const saved = await db.review.findUniqueOrThrow({ where: { orderItemId: item.id } });
    expect(saved).toMatchObject({ rating: 4, userId: customer.id, productId: ctx.product.id, isHidden: false });
    expect(await db.product.findUniqueOrThrow({ where: { id: ctx.product.id } })).toMatchObject({
      ratingAvg: 4,
      ratingCount: 1,
    });
    expect(await db.notification.count({ where: { userId: ctx.user.id, type: "review.new" } })).toBe(1);

    // Second attempt on the same purchased item fails.
    await expect(createReview(customer.id, review(item.id, 1))).rejects.toThrow("You have already reviewed this item");
    expect(await db.review.count()).toBe(1);
  });

  it("averages ratings across purchases and excludes hidden reviews", async () => {
    const ctx = await setup();
    const admin = await createAdmin();
    const first = await createCustomer();
    const second = await createCustomer();
    const third = await createCustomer();

    await createReview(first.id, review((await purchase(first, ctx, { deliver: true })).id, 5));
    await createReview(second.id, review((await purchase(second, ctx, { deliver: true })).id, 4));
    await createReview(third.id, review((await purchase(third, ctx, { deliver: true })).id, 2));

    let product = await db.product.findUniqueOrThrow({ where: { id: ctx.product.id } });
    expect(product).toMatchObject({ ratingAvg: 3.7, ratingCount: 3 }); // 11 / 3 = 3.67 -> 3.7

    const low = await db.review.findFirstOrThrow({ where: { rating: 2 } });
    await setReviewHidden(admin.id, low.id, true);
    product = await db.product.findUniqueOrThrow({ where: { id: ctx.product.id } });
    expect(product).toMatchObject({ ratingAvg: 4.5, ratingCount: 2 });
    expect(await db.auditLog.count({ where: { action: "review.hide", entityId: low.id } })).toBe(1);
  });

  it("a customer cannot review an item from someone else's order", async () => {
    const ctx = await setup();
    const buyer = await createCustomer();
    const item = await purchase(buyer, ctx, { deliver: true });
    const stranger = await createCustomer();
    await expect(createReview(stranger.id, review(item.id, 1))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("only the product's vendor can reply to a review", async () => {
    const ctx = await setup();
    const customer = await createCustomer();
    const item = await purchase(customer, ctx, { deliver: true });
    await createReview(customer.id, review(item.id, 5));
    const saved = await db.review.findFirstOrThrow();

    const otherVendor = await createVendor();
    await expect(replyToReview(otherVendor.vendor.id, saved.id, "Thanks!")).rejects.toBeInstanceOf(ForbiddenError);

    await replyToReview(ctx.vendor.id, saved.id, "  Thank you for shopping with us!  ");
    expect((await db.review.findUniqueOrThrow({ where: { id: saved.id } })).vendorReply).toBe(
      "Thank you for shopping with us!",
    );
  });
});
