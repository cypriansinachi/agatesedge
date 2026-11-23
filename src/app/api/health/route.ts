/**
 * Deployment health check: GET /api/health
 * Confirms the backend can reach the database and reports which integrations
 * are configured (never their secrets). Useful right after a Vercel deploy.
 */
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { appUrl, flutterwaveConfig, onVercel, paymentsSimulated, storageDriver } from "@/lib/env";

export async function GET() {
  await connection();
  const started = Date.now();
  let database: "ok" | "unreachable" = "ok";
  let counts: { categories: number; products: number; services: number; users: number } | null = null;
  try {
    const [categories, products, services, users] = await Promise.all([
      db.category.count(),
      db.product.count(),
      db.service.count(),
      db.user.count(),
    ]);
    counts = { categories, products, services, users };
  } catch (error) {
    database = "unreachable";
    console.error("[health] database check failed", error);
  }
  const flw = flutterwaveConfig();
  const body = {
    status: database === "ok" ? "ok" : "degraded",
    database,
    databaseLatencyMs: Date.now() - started,
    counts,
    appUrl: appUrl(),
    // Better Auth refuses to start in production without a real secret, which breaks every page.
    authSecret: (process.env.BETTER_AUTH_SECRET ?? "").length >= 32 ? "configured" : "missing",
    payments: paymentsSimulated() ? "simulated" : flw.secretKey ? "flutterwave" : "flutterwave (not configured)",
    webhookSecretConfigured: Boolean(flw.secretHash),
    storage: onVercel() && storageDriver() === "local" ? "not configured (connect a Vercel Blob store)" : storageDriver(),
    email: process.env.SMTP_HOST ? "smtp" : "disabled",
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
  };
  return NextResponse.json(body, { status: database === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
