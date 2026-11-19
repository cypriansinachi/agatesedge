import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";
import { db } from "./db";

export type Role = "customer" | "vendor" | "admin";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
}

function normaliseRole(role: unknown): Role {
  return role === "admin" || role === "vendor" ? role : "customer";
}

/**
 * Reads the session for the current request (deduplicated per render).
 * Returns null for anonymous or banned users.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;
  const u = session.user;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image ?? null,
    role: normaliseRole(u.role),
  };
});

/** Redirects to sign-in when there is no user. */
export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in");
  return user;
}

/** Requires one of the given roles; otherwise redirects to /forbidden. */
export async function requireRole(roles: Role | Role[], next?: string): Promise<CurrentUser> {
  const user = await requireUser(next);
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(user.role)) redirect("/forbidden");
  return user;
}

export function requireAdmin(): Promise<CurrentUser> {
  return requireRole("admin", "/admin");
}

export const getVendorProfileByUserId = cache((userId: string) =>
  db.vendorProfile.findUnique({ where: { userId } }),
);

/**
 * Requires a signed-in vendor with an APPROVED store.
 * Applicants or suspended vendors are sent to /sell where their status is shown.
 */
export async function requireVendor() {
  const user = await requireRole("vendor", "/vendor");
  const vendor = await getVendorProfileByUserId(user.id);
  if (!vendor || vendor.status !== "APPROVED") redirect("/sell");
  return { user, vendor };
}
