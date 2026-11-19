/** Runtime configuration helpers (read lazily so tests can override process.env). */

const stripSlash = (url: string) => url.replace(/\/$/, "");

/**
 * Public base URL of the app. Order of precedence:
 *  1. APP_URL (set this to your custom domain in production)
 *  2. Vercel: the production domain for production deployments, otherwise the
 *     deployment's own URL (so preview deployments redirect back to themselves)
 *  3. http://localhost:3000
 */
export function appUrl(): string {
  if (process.env.APP_URL) return stripSlash(process.env.APP_URL);
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VERCEL_ENV === "production" && prod) return `https://${prod}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/** True when running on Vercel (read-only filesystem, serverless functions). */
export function onVercel(): boolean {
  return Boolean(process.env.VERCEL);
}

export function paymentsSimulated(): boolean {
  return process.env.PAYMENTS_SIMULATED === "true";
}

export function flutterwaveConfig() {
  return {
    baseUrl: (process.env.FLW_BASE_URL ?? "https://api.flutterwave.com/v3").replace(/\/$/, ""),
    secretKey: process.env.FLW_SECRET_KEY ?? "",
    secretHash: process.env.FLW_SECRET_HASH ?? "",
  };
}

export type StorageDriver = "local" | "cloudinary" | "vercel-blob";

/**
 * Where uploaded images go. Explicit STORAGE_DRIVER wins; otherwise Vercel Blob is
 * used automatically when a Blob store is connected (BLOB_READ_WRITE_TOKEN).
 */
export function storageDriver(): StorageDriver {
  const explicit = process.env.STORAGE_DRIVER;
  if (explicit === "cloudinary" || explicit === "vercel-blob" || explicit === "local") return explicit;
  return process.env.BLOB_READ_WRITE_TOKEN ? "vercel-blob" : "local";
}
