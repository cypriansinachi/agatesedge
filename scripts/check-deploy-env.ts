/**
 * Deployment preflight, run first by `pnpm vercel-build`.
 *
 * Fails the build, with a plain explanation, when a setting the app cannot run
 * without is missing. Without this the build succeeds and every page fails at
 * runtime (for example Better Auth refuses to start in production without
 * BETTER_AUTH_SECRET). Settings that only disable a feature produce warnings.
 */
import "dotenv/config";

const WHERE = "Vercel: Project > Settings > Environment Variables (tick Production and Preview), then redeploy.";
const PLACEHOLDERS = new Set(["change-me-to-a-long-random-string", "change-me-webhook-hash"]);

const errors: string[] = [];
const warnings: string[] = [];
const env = (name: string) => process.env[name]?.trim() ?? "";
const isSet = (name: string) => env(name) !== "" && !PLACEHOLDERS.has(env(name));

if (!env("DATABASE_URL")) {
  errors.push("DATABASE_URL is not set. Connect a Neon Postgres database (Vercel: Storage > Neon), which adds it automatically.");
}

const secret = env("BETTER_AUTH_SECRET");
if (!isSet("BETTER_AUTH_SECRET")) {
  errors.push(
    "BETTER_AUTH_SECRET is not set. Sign-in cannot work without it and every page would fail. Generate one with `openssl rand -base64 32`.",
  );
} else if (secret.length < 32) {
  errors.push("BETTER_AUTH_SECRET is too short. Use at least 32 random characters (`openssl rand -base64 32`).");
}

if (!isSet("ADMIN_EMAIL") || !isSet("ADMIN_PASSWORD")) {
  warnings.push("ADMIN_EMAIL / ADMIN_PASSWORD are not set, so no administrator account will be created on a new database.");
}

const demo = env("SEED_DEMO_DATA").toLowerCase();
if (demo === "true") {
  warnings.push(
    "SEED_DEMO_DATA is true: an empty store gets demo stores, products and orders, and the sign-in page offers the demo customer and vendor logins. Set it to remove before real launch.",
  );
} else if (demo && demo !== "remove" && demo !== "false") {
  errors.push(`SEED_DEMO_DATA must be "true", "remove", "false" or unset (it is "${env("SEED_DEMO_DATA")}").`);
}

if (env("PAYMENTS_SIMULATED") === "true") {
  warnings.push("PAYMENTS_SIMULATED is true: checkout uses the built-in simulator and no real money is taken.");
} else {
  if (!isSet("FLW_SECRET_KEY") || env("FLW_SECRET_KEY").includes("xxxxxxxx")) {
    warnings.push("FLW_SECRET_KEY is not set, so customers cannot pay (checkout shows 'Payments are temporarily unavailable').");
  }
  if (!isSet("FLW_SECRET_HASH")) {
    warnings.push("FLW_SECRET_HASH is not set, so Flutterwave webhooks will be rejected.");
  }
}

if (process.env.VERCEL && !env("BLOB_READ_WRITE_TOKEN") && !["cloudinary"].includes(env("STORAGE_DRIVER"))) {
  warnings.push("No image storage: connect a Vercel Blob store (Storage > Blob) so vendors can upload product photos.");
}

if (!env("SMTP_HOST")) {
  warnings.push("SMTP_HOST is not set, so emails (order confirmations, shipping updates) are disabled.");
}

for (const w of warnings) console.warn(`[preflight] warning: ${w}`);

if (errors.length > 0) {
  console.error("\n[preflight] The deployment is missing required settings:\n");
  for (const e of errors) console.error(`  - ${e}`);
  console.error(`\nSet them in ${WHERE}\n`);
  process.exit(1);
}
console.log("[preflight] required settings present");
