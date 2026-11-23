"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionResult } from "@/lib/errors";
import { requireAdmin, requireUser, requireVendor } from "@/lib/rbac";
import {
  closeRequestSchema,
  quoteSchema,
  serviceMessageSchema,
  serviceRequestSchema,
  serviceReviewSchema,
  serviceSchema,
} from "@/lib/validators/service";
import {
  createService,
  deleteService,
  reinstateService,
  setServicePaused,
  suspendService,
  updateService,
} from "../services/service-listing.service";
import {
  acceptQuote,
  closeServiceRequest,
  completeServiceRequest,
  createServiceRequest,
  postServiceMessage,
  reviewServiceRequest,
  sendQuote,
} from "../services/service-request.service";
import { formToObject, parseInput, runAction } from "./_utils";

// ------------------------------------------------------------ customer

export async function requestServiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser(String(formData.get("returnTo") ?? "/services"));
  let requestId: string | null = null;
  const result = await runAction(async () => {
    const parsed = parseInput(serviceRequestSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    const request = await createServiceRequest(user, parsed.data);
    requestId = request.id;
    return { ok: true };
  });
  if (result.ok && requestId) redirect(`/account/services/${requestId}?sent=1`);
  return result;
}

export async function acceptQuoteAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    await acceptQuote({ party: "customer", userId: user.id }, String(formData.get("requestId")));
    refresh();
    return { ok: true, message: "Quote accepted. The engineer's phone number is now shown on this page." };
  });
}

export async function customerCancelRequestAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const parsed = parseInput(closeRequestSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await closeServiceRequest({ party: "customer", userId: user.id }, parsed.data.requestId, parsed.data.reason);
    refresh();
    return { ok: true, message: "Request cancelled" };
  });
}

export async function customerMessageAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const parsed = parseInput(serviceMessageSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await postServiceMessage({ party: "customer", userId: user.id }, parsed.data.requestId, parsed.data.body);
    refresh();
    return { ok: true };
  });
}

export async function reviewServiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return runAction(async () => {
    const parsed = parseInput(serviceReviewSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await reviewServiceRequest(user.id, parsed.data);
    refresh();
    return { ok: true, message: "Thanks for your review" };
  });
}

// ------------------------------------------------------------ provider

export async function createServiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  const result = await runAction(async () => {
    const parsed = parseInput(serviceSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await createService(vendor.id, parsed.data);
    return { ok: true };
  });
  if (result.ok) redirect("/vendor/services?created=1");
  return result;
}

export async function updateServiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(serviceSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await updateService(vendor.id, String(formData.get("serviceId")), parsed.data);
    refresh();
    return { ok: true, message: "Service saved" };
  });
}

export async function toggleServicePausedAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  const paused = formData.get("paused") === "true";
  return runAction(async () => {
    await setServicePaused(vendor.id, String(formData.get("serviceId")), paused);
    refresh();
    return { ok: true, message: paused ? "Service paused. Customers can't see it." : "Service is live again" };
  });
}

export async function deleteServiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { vendor } = await requireVendor();
  const result = await runAction(async () => {
    await deleteService(vendor.id, String(formData.get("serviceId")));
    return { ok: true };
  });
  if (result.ok) redirect("/vendor/services");
  return result;
}

export async function sendQuoteAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { user, vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(quoteSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await sendQuote({ party: "provider", userId: user.id, vendorId: vendor.id }, parsed.data);
    refresh();
    return { ok: true, message: "Quote sent. The customer has been notified." };
  });
}

export async function providerCloseRequestAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { user, vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(closeRequestSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await closeServiceRequest({ party: "provider", userId: user.id, vendorId: vendor.id }, parsed.data.requestId, parsed.data.reason);
    refresh();
    return { ok: true, message: "The customer has been notified" };
  });
}

export async function completeRequestAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { user, vendor } = await requireVendor();
  return runAction(async () => {
    await completeServiceRequest({ party: "provider", userId: user.id, vendorId: vendor.id }, String(formData.get("requestId")));
    refresh();
    return { ok: true, message: "Job marked as completed" };
  });
}

export async function providerMessageAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { user, vendor } = await requireVendor();
  return runAction(async () => {
    const parsed = parseInput(serviceMessageSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    await postServiceMessage({ party: "provider", userId: user.id, vendorId: vendor.id }, parsed.data.requestId, parsed.data.body);
    refresh();
    return { ok: true };
  });
}

// --------------------------------------------------------------- admin

export async function suspendServiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    const reason = String(formData.get("reason") ?? "").trim();
    if (reason.length < 5) return { ok: false, error: "Give a reason of at least 5 characters", fieldErrors: { reason: ["Too short"] } };
    await suspendService(admin.id, String(formData.get("serviceId")), reason.slice(0, 500));
    refresh();
    return { ok: true, message: "Service suspended" };
  });
}

export async function reinstateServiceAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return runAction(async () => {
    await reinstateService(admin.id, String(formData.get("serviceId")));
    refresh();
    return { ok: true, message: "Service reinstated" };
  });
}
