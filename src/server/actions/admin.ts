"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/errors";
import { percentToBps } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { brandSchema, categorySchema, commissionOverrideSchema, reasonSchema, settingsSchema } from "@/lib/validators/admin";
import { cancelSchema } from "@/lib/validators/order";
import {
  deleteBrand,
  deleteCategory,
  saveBrand,
  saveCategory,
  setUserBanned,
  setUserRole,
} from "../services/admin.service";
import { cancelVendorOrder, markDelivered, markRefunded } from "../services/order.service";
import { reverifyPayment } from "../services/payment.service";
import { approvePayout, rejectPayout } from "../services/payout.service";
import { moderateProduct, setFeatured } from "../services/product.service";
import { setReviewHidden } from "../services/review.service";
import { updateSettings } from "../services/settings.service";
import {
  approveVendor,
  rejectVendor,
  setVendorCommission,
  suspendVendor,
} from "../services/vendor.service";
import { formToObject, parseInput, runAction } from "./_utils";

const id = (formData: FormData, key = "id") => z.string().min(1).parse(formData.get(key));

// ---------------------------------------------------------------- vendors

export async function approveVendorAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    await approveVendor(admin.id, id(formData));
    updateTag("products");
    refresh();
    return { ok: true, message: "Vendor approved" };
  });
}

export async function rejectVendorAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(reasonSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await rejectVendor(admin.id, parsed.data.id, parsed.data.reason);
    refresh();
    return { ok: true, message: "Application rejected" };
  });
}

export async function suspendVendorAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(reasonSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await suspendVendor(admin.id, parsed.data.id, parsed.data.reason);
    updateTag("products");
    refresh();
    return { ok: true, message: "Vendor suspended — their products are hidden" };
  });
}

export async function setCommissionAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(commissionOverrideSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const bps = parsed.data.commissionPercent === undefined ? null : percentToBps(parsed.data.commissionPercent);
    await setVendorCommission(admin.id, parsed.data.vendorId, bps);
    refresh();
    return { ok: true, message: bps === null ? "Using platform default commission" : "Commission updated" };
  });
}

// --------------------------------------------------------------- products

export async function approveProductAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    await moderateProduct(admin.id, id(formData), "approve");
    updateTag("products");
    refresh();
    return { ok: true, message: "Product approved and live" };
  });
}

export async function rejectProductAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(reasonSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await moderateProduct(admin.id, parsed.data.id, "reject", parsed.data.reason);
    updateTag("products");
    refresh();
    return { ok: true, message: "Product rejected" };
  });
}

export async function toggleFeaturedAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const featured = formData.get("featured") === "true";
    await setFeatured(admin.id, id(formData), featured);
    updateTag("products");
    refresh();
    return { ok: true, message: featured ? "Product featured on the home page" : "Removed from featured" };
  });
}

export async function hideReviewAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const hidden = formData.get("hidden") === "true";
    await setReviewHidden(admin.id, id(formData), hidden);
    refresh();
    return { ok: true, message: hidden ? "Review hidden" : "Review restored" };
  });
}

// ---------------------------------------------------- categories & brands

export async function saveCategoryAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(categorySchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const categoryId = formData.get("categoryId");
    await saveCategory(admin.id, parsed.data, typeof categoryId === "string" && categoryId ? categoryId : undefined);
    updateTag("categories");
    refresh();
    return { ok: true, message: "Category saved" };
  });
}

export async function deleteCategoryAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    await deleteCategory(admin.id, id(formData));
    updateTag("categories");
    refresh();
    return { ok: true, message: "Category deleted" };
  });
}

export async function saveBrandAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(brandSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const brandId = formData.get("brandId");
    await saveBrand(admin.id, parsed.data.name, typeof brandId === "string" && brandId ? brandId : undefined);
    refresh();
    return { ok: true, message: "Brand saved" };
  });
}

export async function deleteBrandAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    await deleteBrand(admin.id, id(formData));
    refresh();
    return { ok: true, message: "Brand deleted" };
  });
}

// ----------------------------------------------------------------- orders

export async function adminCancelVendorOrderAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(cancelSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await cancelVendorOrder({ kind: "admin", userId: admin.id }, parsed.data);
    refresh();
    return { ok: true, message: "Shipment cancelled" };
  });
}

export async function adminMarkDeliveredAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    await markDelivered({ kind: "admin", userId: admin.id }, id(formData, "vendorOrderId"));
    refresh();
    return { ok: true, message: "Marked as delivered" };
  });
}

export async function markRefundedAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    await markRefunded(admin.id, id(formData, "vendorOrderId"));
    refresh();
    return { ok: true, message: "Refund recorded" };
  });
}

export async function reverifyPaymentAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  return runAction(async () => {
    const result = await reverifyPayment(id(formData, "paymentId"));
    refresh();
    return { ok: true, message: `Payment status: ${result.status.replace("_", " ")}` };
  });
}

// ---------------------------------------------------------------- payouts

export async function approvePayoutAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const method = formData.get("method") === "manual" ? "manual" : "transfer";
    const res = await approvePayout(admin.id, id(formData), method);
    refresh();
    return { ok: true, message: res.status === "PAID" ? "Payout marked as paid" : "Transfer initiated" };
  });
}

export async function rejectPayoutAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(reasonSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await rejectPayout(admin.id, parsed.data.id, parsed.data.reason);
    refresh();
    return { ok: true, message: "Payout rejected and funds returned" };
  });
}

// ------------------------------------------------------------------ users

export async function banUserAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const banned = formData.get("banned") === "true";
    await setUserBanned(admin.id, id(formData), banned, String(formData.get("reason") ?? "") || undefined);
    refresh();
    return { ok: true, message: banned ? "User banned and signed out" : "User unbanned" };
  });
}

export async function setRoleAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const role = z.enum(["customer", "vendor", "admin"]).parse(formData.get("role"));
    await setUserRole(admin.id, id(formData), role);
    refresh();
    return { ok: true, message: "Role updated" };
  });
}

// --------------------------------------------------------------- settings

export async function updateSettingsAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const parsed = parseInput(settingsSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const d = parsed.data;
    await updateSettings(admin.id, {
      commissionBps: percentToBps(d.commissionPercent),
      holdDays: d.holdDays,
      shippingFeeKobo: d.shippingFee,
      freeShippingMinKobo: d.freeShippingMin ?? null,
      minPayoutKobo: d.minPayout,
      autoApproveProducts: d.autoApproveProducts,
    });
    refresh();
    return { ok: true, message: "Settings saved" };
  });
}
