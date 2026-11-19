"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/errors";
import { requireUser } from "@/lib/rbac";
import { addressSchema, profileSchema } from "@/lib/validators/account";
import { checkoutSchema, reviewSchema } from "@/lib/validators/order";
import { db } from "@/lib/db";
import { deleteAddress, saveAddress } from "../services/address.service";
import { addToCart, removeCartItem, updateCartItem } from "../services/cart.service";
import { markAllRead, markRead } from "../services/notification.service";
import { cancelUnpaidOrder, markDelivered, placeOrder, startPayment } from "../services/order.service";
import { createReview } from "../services/review.service";
import { toggleWishlist } from "../services/wishlist.service";
import { formToObject, parseInput, runAction } from "./_utils";

const idSchema = z.string().min(1);

// ----------------------------------------------------------------- cart

export async function addToCartAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const productId = String(formData.get("productId") ?? "");
  const user = await requireUser(`/products/${formData.get("slug") ?? ""}`);
  return runAction(async () => {
    const quantity = Number(formData.get("quantity") ?? 1) || 1;
    await addToCart(user.id, idSchema.parse(productId), quantity);
    refresh();
    return { ok: true, message: "Added to cart" };
  });
}

export async function buyNowAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const result = await addToCartAction(_prev, formData);
  if (result.ok) redirect("/cart");
  return result;
}

export async function updateCartItemAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/cart");
  return runAction(async () => {
    await updateCartItem(user.id, String(formData.get("itemId")), Number(formData.get("quantity")));
    refresh();
    return { ok: true };
  });
}

export async function removeCartItemAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/cart");
  return runAction(async () => {
    await removeCartItem(user.id, String(formData.get("itemId")));
    refresh();
    return { ok: true, message: "Item removed" };
  });
}

// ------------------------------------------------------------- checkout

export async function placeOrderAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/checkout");
  let checkoutUrl: string | null = null;
  const result = await runAction(async () => {
    const parsed = parseInput(checkoutSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const order = await placeOrder(user, parsed.data);
    checkoutUrl = order.checkoutUrl;
    return { ok: true };
  });
  if (result.ok && checkoutUrl) redirect(checkoutUrl);
  return result;
}

export async function retryPaymentAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/orders");
  let checkoutUrl: string | null = null;
  const result = await runAction(async () => {
    const res = await startPayment(String(formData.get("orderId")), user);
    checkoutUrl = res.checkoutUrl;
    return { ok: true };
  });
  if (result.ok && checkoutUrl) redirect(checkoutUrl);
  return result;
}

export async function cancelUnpaidOrderAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/orders");
  return runAction(async () => {
    await cancelUnpaidOrder(user.id, String(formData.get("orderId")));
    refresh();
    return { ok: true, message: "Order cancelled" };
  });
}

export async function confirmDeliveryAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/orders");
  return runAction(async () => {
    await markDelivered({ kind: "customer", userId: user.id }, String(formData.get("vendorOrderId")));
    refresh();
    return { ok: true, message: "Thanks for confirming delivery!" };
  });
}

export async function submitReviewAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/orders");
  return runAction(async () => {
    const parsed = parseInput(reviewSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await createReview(user.id, parsed.data);
    refresh();
    return { ok: true, message: "Review submitted — thank you!" };
  });
}

// -------------------------------------------------------------- account

export async function saveAddressAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/addresses");
  return runAction(async () => {
    const parsed = parseInput(addressSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const addressId = formData.get("addressId");
    await saveAddress(user.id, parsed.data, typeof addressId === "string" && addressId ? addressId : undefined);
    refresh();
    return { ok: true, message: "Address saved" };
  });
}

export async function deleteAddressAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/addresses");
  return runAction(async () => {
    await deleteAddress(user.id, String(formData.get("addressId")));
    refresh();
    return { ok: true, message: "Address deleted" };
  });
}

export async function toggleWishlistAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser(`/products/${formData.get("slug") ?? ""}`);
  return runAction(async () => {
    const added = await toggleWishlist(user.id, idSchema.parse(formData.get("productId")));
    refresh();
    return { ok: true, message: added ? "Saved to wishlist" : "Removed from wishlist" };
  });
}

export async function markNotificationsReadAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const id = formData.get("id");
    if (typeof id === "string" && id) await markRead(user.id, id);
    else await markAllRead(user.id);
    refresh();
    return { ok: true };
  });
}

export async function updateProfileAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/account/profile");
  return runAction(async () => {
    const parsed = parseInput(profileSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await db.user.update({ where: { id: user.id }, data: { name: parsed.data.name } });
    refresh();
    return { ok: true, message: "Profile updated" };
  });
}
