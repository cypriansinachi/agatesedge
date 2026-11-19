"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { ActionResult } from "@/lib/errors";
import { signInSchema, signUpSchema } from "@/lib/validators/account";
import { formToObject, parseInput, runAction } from "./_utils";

/** Only allow same-site relative redirects. */
function safeNext(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

function homeForRole(role: string | null | undefined) {
  return role === "admin" ? "/admin" : role === "vendor" ? "/vendor" : "/";
}

export async function signUpAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const result = await runAction(async () => {
    const parsed = parseInput(signUpSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    try {
      await auth.api.signUpEmail({
        body: { name: parsed.data.name, email: parsed.data.email, password: parsed.data.password },
        headers: await headers(),
      });
    } catch (error) {
      if (isAPIError(error)) {
        return { ok: false, error: error.message || "Could not create your account" };
      }
      throw error;
    }
    return { ok: true };
  });
  if (result.ok) redirect(safeNext(formData.get("next")) ?? "/");
  return result;
}

export async function signInAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  let role: string | null | undefined;
  const result = await runAction(async () => {
    const parsed = parseInput(signInSchema, formToObject(formData));
    if (!parsed.success) return parsed.result;
    try {
      await auth.api.signInEmail({
        body: { email: parsed.data.email, password: parsed.data.password },
        headers: await headers(),
      });
    } catch (error) {
      if (isAPIError(error)) {
        return { ok: false, error: error.message || "Invalid email or password" };
      }
      throw error;
    }
    role = (await db.user.findUnique({ where: { email: parsed.data.email }, select: { role: true } }))?.role;
    return { ok: true };
  });
  if (result.ok) redirect(safeNext(formData.get("next")) ?? homeForRole(role));
  return result;
}

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
