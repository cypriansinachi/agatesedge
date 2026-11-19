import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { db } from "./db";
import { appUrl } from "./env";

/**
 * Origins allowed to call the auth API: the app URL plus, on Vercel, the
 * deployment, branch and production URLs (so sign-in works on preview deployments).
 */
function trustedOrigins(): string[] {
  const hosts = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL];
  const origins = [appUrl(), process.env.BETTER_AUTH_URL, ...hosts.filter(Boolean).map((h) => `https://${h}`)];
  return [...new Set(origins.filter((o): o is string => Boolean(o)).map((o) => o.replace(/\/$/, "")))];
}

export const auth = betterAuth({
  appName: "Agatesedge",
  baseURL: process.env.BETTER_AUTH_URL ?? appUrl(),
  trustedOrigins: trustedOrigins(),
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh expiry daily
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    window: 60,
    max: 100,
  },
  plugins: [
    // Adds role / banned fields and blocks banned users from signing in.
    admin({ defaultRole: "customer", adminRoles: ["admin"] }),
    // Lets Server Actions set auth cookies.
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
