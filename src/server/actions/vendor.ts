"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { AppError, type ActionResult } from "@/lib/errors";
import { requireUser, requireVendor } from "@/lib/rbac";
import { filesFromForm, saveImage } from "@/lib/storage";
import { cancelSchema, shipSchema } from "@/lib/validators/order";
import { productSchema, stockUpdateSchema } from "@/lib/validators/product";
import {
  bankDetailsSchema,
  payoutRequestSchema,
  storeSettingsSchema,
  vendorApplicationSchema,
} from "@/lib/validators/vendor";
import { parseSpecTemplate, specsFromForm } from "../domain/specs";
import { cancelVendorOrder, markDelivered, shipVendorOrder } from "../services/order.service";
import { requestPayout } from "../services/payout.service";
import {
  archiveProduct,
  createProduct,
  deleteProduct,
  updateProduct,
  updateStock,
} from "../services/product.service";
import { replyToReview } from "../services/review.service";
import {
  applyAsVendor,
  resolveBankAccount,
  updateBankDetails,
  updateStoreSettings,
} from "../services/vendor.service";
import { formToObject, parseInput, runAction } from "./_utils";

const MAX_IMAGES = 6;

// ------------------------------------------------------------ onboarding

export async function applyAsVendorAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser("/sell");
  return runAction(async () => {
    const parsed = parseInput(vendorApplicationSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await applyAsVendor(user, parsed.data);
    refresh();
    return { ok: true, message: "Application submitted! We'll review it shortly." };
  });
}

/** Live bank-account lookup used by the application and bank-details forms. */
export async function resolveAccountAction(
  _prev: ActionResult<{ accountName: string }>,
  formData: FormData,
): Promise<ActionResult<{ accountName: string }>> {
  await requireUser();
  return runAction<{ accountName: string }>(async () => {
    const parsed = parseInput(bankDetailsSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const { accountName } = await resolveBankAccount(parsed.data.accountNumber, parsed.data.bankCode);
    return { ok: true, data: { accountName } };
  });
}

// --------------------------------------------------------------- products

async function productPayload(formData: FormData) {
  const raw = formToObject(formData);
  const parsed = parseInput(productSchema, raw);
  if (!parsed.success) return { error: parsed.result };
  const category = await db.category.findUnique({ where: { id: parsed.data.categoryId }, select: { specTemplate: true } });
  const specs = specsFromForm(parseSpecTemplate(category?.specTemplate), raw);
  const files = filesFromForm(formData, "images");
  return { data: parsed.data, specs, files };
}

export async function createProductAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  let productId: string | null = null;
  const result = await runAction(async () => {
    const payload = await productPayload(formData);
    if ("error" in payload) return payload.error!;
    if (payload.files.length === 0 && payload.data.intent === "submit") throw new AppError("Add at least one product image");
    if (payload.files.length > MAX_IMAGES) throw new AppError(`You can upload up to ${MAX_IMAGES} images`);
    const urls = await Promise.all(payload.files.map((f) => saveImage(f, "products")));
    const product = await createProduct(vendor, payload.data, payload.specs, urls.map((u) => u.url));
    productId = product.id;
    updateTag("products");
    return { ok: true };
  });
  if (result.ok && productId) redirect(`/vendor/products/${productId}?created=1`);
  return result;
}

export async function updateProductAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    const productId = String(formData.get("productId"));
    const payload = await productPayload(formData);
    if ("error" in payload) return payload.error!;
    const removeIds = formData.getAll("removeImageIds").map(String);
    const existingCount = await db.productImage.count({ where: { productId, product: { vendorId: vendor.id } } });
    const finalCount = existingCount - removeIds.length + payload.files.length;
    if (finalCount > MAX_IMAGES) throw new AppError(`A product can have at most ${MAX_IMAGES} images`);
    if (finalCount < 1 && payload.data.intent === "submit") throw new AppError("A product needs at least one image");
    const urls = await Promise.all(payload.files.map((f) => saveImage(f, "products")));
    await updateProduct(vendor, productId, payload.data, payload.specs, urls.map((u) => u.url), removeIds);
    updateTag("products");
    refresh();
    return { ok: true, message: "Product saved" };
  });
}

export async function updateStockAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(stockUpdateSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await updateStock(vendor.id, parsed.data.productId, parsed.data.stockQty);
    refresh();
    return { ok: true, message: "Stock updated" };
  });
}

export async function archiveProductAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    await archiveProduct(vendor.id, String(formData.get("productId")));
    updateTag("products");
    refresh();
    return { ok: true, message: "Product archived" };
  });
}

export async function deleteProductAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  const result = await runAction(async () => {
    await deleteProduct(vendor.id, String(formData.get("productId")));
    updateTag("products");
    return { ok: true };
  });
  if (result.ok) redirect("/vendor/products");
  return result;
}

// ----------------------------------------------------------------- orders

export async function shipOrderAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { user, vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(shipSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await shipVendorOrder({ kind: "vendor", userId: user.id, vendorId: vendor.id }, parsed.data);
    refresh();
    return { ok: true, message: "Marked as shipped. The customer has been notified." };
  });
}

export async function deliverOrderAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { user, vendor } = await requireVendor();
  return runAction(async () => {
    await markDelivered({ kind: "vendor", userId: user.id, vendorId: vendor.id }, String(formData.get("vendorOrderId")));
    refresh();
    return { ok: true, message: "Marked as delivered" };
  });
}

export async function vendorCancelOrderAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { user, vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(cancelSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await cancelVendorOrder({ kind: "vendor", userId: user.id, vendorId: vendor.id }, parsed.data);
    refresh();
    return { ok: true, message: "Order cancelled and stock restored" };
  });
}

// ---------------------------------------------------------------- payouts

export async function requestPayoutAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(payoutRequestSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await requestPayout(vendor.id, parsed.data.amount);
    refresh();
    return { ok: true, message: "Payout requested. You'll be notified when it's processed." };
  });
}

// -------------------------------------------------------------- settings

export async function updateStoreAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(storeSettingsSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const [logo] = filesFromForm(formData, "logo");
    const logoUrl = logo ? (await saveImage(logo, "stores")).url : undefined;
    await updateStoreSettings(vendor.id, parsed.data, logoUrl);
    refresh();
    return { ok: true, message: "Store settings saved" };
  });
}

export async function updateBankAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(bankDetailsSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await updateBankDetails(vendor.id, parsed.data);
    refresh();
    return { ok: true, message: "Bank details verified and saved" };
  });
}

export async function replyReviewAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    await replyToReview(vendor.id, String(formData.get("reviewId")), String(formData.get("reply") ?? "").slice(0, 1000));
    refresh();
    return { ok: true, message: "Reply saved" };
  });
}
