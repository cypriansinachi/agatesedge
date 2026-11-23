# 7. Installation and Deployment

This document explains how to run Agatesedge on a development machine, how to connect it to Flutterwave in test mode, how to run the automated tests and render the documentation diagrams, and how to deploy it to production on Vercel with Neon PostgreSQL and Cloudinary. A reference of all environment variables is given in §7.6. The deployment architecture is described in [02-architecture.md §2.3](02-architecture.md#23-deployment-architecture).

---

## 7.1 Local Development Setup

### 7.1.1 Prerequisites

| Software | Version | Purpose |
|---|---|---|
| Node.js | 22 LTS (22.13 or later) | Runs Next.js, Prisma, the seed script and the diagram renderer |
| pnpm | 9.15.9 (declared in `package.json`; enable with `corepack enable`) | Package manager |
| Docker Desktop (or Docker Engine with Compose v2) | Current | Runs PostgreSQL 16 and Mailpit |
| Git | Any recent | Source control |
| cloudflared or ngrok | Optional | Public tunnel for Flutterwave webhooks (§7.2) |
| Flutterwave account | Optional (test mode) | Real payment flow; not needed with the simulator |

### 7.1.2 Steps

```bash
# 1. Start PostgreSQL (host port 5433) and Mailpit (SMTP 1025, web UI 8025)
docker compose up -d

# 2. Install dependencies (also runs `prisma generate` via the postinstall script)
pnpm install

# 3. Create the local environment file and edit it
cp .env.example .env
#    - set BETTER_AUTH_SECRET to a random value:  openssl rand -base64 32
#    - for an offline demonstration set PAYMENTS_SIMULATED="true"

# 4. Create the database schema from the migrations
pnpm db:migrate

# 5. Load the demonstration data (WARNING: empties every table first)
pnpm db:seed

# 6. Start the development server
pnpm dev
```

Then open:

| URL | What it is |
|---|---|
| http://localhost:3000 | Agatesedge |
| http://localhost:8025 | Mailpit inbox (all emails sent by Agatesedge in development) |

Sign in with the demonstration accounts listed in [06-user-manual.md §6.1.1](06-user-manual.md#611-demonstration-accounts) (password `Password123!`).

### 7.1.3 Notes

- **Ports.** PostgreSQL is published on host port **5433** (not 5432) to avoid clashing with a locally installed PostgreSQL. `DATABASE_URL` in `.env.example` already uses 5433.
- **Test database.** On the *first* start of the PostgreSQL container, `docker/init-test-db.sql` creates a second database, `voltmart_test`, for the integration tests. If the Docker volume already existed before that script was added, create it manually:

  ```bash
  docker compose exec postgres createdb -U voltmart voltmart_test
  ```

- **Seeding is destructive.** `pnpm db:seed` truncates every table before inserting the demonstration data. Demo products use the freely licensed photos committed in `public/seed/photos/` (credited on `/credits`); any product without a photo gets a plain placeholder written to `public/seed/products/`. Use `pnpm db:reset` to drop, re-migrate and re-seed in one step.
- **Useful scripts.**

  | Script | Command | Purpose |
  |---|---|---|
  | `pnpm db:up` | `docker compose up -d` | Start the containers |
  | `pnpm db:migrate` | `prisma migrate dev` | Apply migrations in development (creates new ones after schema changes) |
  | `pnpm db:deploy` | `prisma migrate deploy` | Apply existing migrations (production, CI) |
  | `pnpm db:seed` | `prisma db seed` → `tsx prisma/seed.ts` | Load demonstration data |
  | `pnpm db:reset` | `prisma migrate reset --force` | Recreate the database and re-seed |
  | `pnpm db:showcase` | `tsx prisma/seed.ts --showcase` | Add or remove demonstration data on a live database without erasing it, as set by `SEED_DEMO_DATA` (§7.5.6) |
  | `pnpm db:studio` | `prisma studio` | Browse the database in a web UI |
  | `pnpm lint` / `pnpm typecheck` | ESLint / `next typegen && tsc --noEmit` | Static checks |
  | `pnpm build` / `pnpm start` | `next build` / `next start` | Production build and server |

- **Stopping.** `docker compose down` stops the containers and keeps the data; `docker compose down -v` also deletes the database volume.

---

## 7.2 Configuring Payments

Agatesedge can take payments in two modes, selected by `PAYMENTS_SIMULATED`.

### 7.2.1 Simulated payments (offline)

Set `PAYMENTS_SIMULATED="true"` in `.env` and restart `pnpm dev`. No Flutterwave account, keys or tunnel are needed:

- checkout redirects to the built-in simulator page `/checkout/simulate`, where a successful or failed payment can be chosen;
- the bank list contains 21 Nigerian banks and account-name resolution returns `TEST ACCOUNT` followed by the last four digits;
- payout transfers succeed immediately.

This mode is intended for demonstrations, automated tests and development without network access. **It must never be enabled in production**, because anyone could then mark orders as paid.

### 7.2.2 Flutterwave test mode

1. Create a Flutterwave account at https://app.flutterwave.com and switch the dashboard to **Test mode**.
2. Copy the test **secret key** from the dashboard's API settings (the link is in the comment in `.env.example`: https://app.flutterwave.com/dashboard/settings/apis) into `.env`. Agatesedge initialises payments on the server, so the public key is not needed.

   ```dotenv
   FLW_SECRET_KEY="FLWSECK_TEST-..."
   FLW_BASE_URL="https://api.flutterwave.com/v3"
   PAYMENTS_SIMULATED="false"
   ```

3. Choose a long random **secret hash** (for example `openssl rand -hex 24`) and put it in `.env` as `FLW_SECRET_HASH`.
4. Expose the local server through a public HTTPS tunnel so that Flutterwave can deliver webhooks:

   ```bash
   # Cloudflare quick tunnel (prints a https://<random>.trycloudflare.com URL)
   cloudflared tunnel --url http://localhost:3000

   # or ngrok (prints a https://<random>.ngrok-free.app URL)
   ngrok http 3000
   ```

5. Following Flutterwave's webhook guide (https://developer.flutterwave.com/docs/webhooks): log in to the dashboard, open **Settings**, then **Webhooks**, and
   - add the webhook **URL** `https://<tunnel-host>/api/webhooks/flutterwave`;
   - set the **secret hash** to the same value as `FLW_SECRET_HASH` (Flutterwave sends it back in the `verif-hash` header);
   - tick the event options and save.
6. Restart `pnpm dev`.

How the two confirmation paths behave:

- **Browser redirect.** After payment, Flutterwave redirects the customer's browser to `APP_URL/api/payments/flutterwave/callback`. Because this is a browser redirect, `APP_URL=http://localhost:3000` works without a tunnel.
- **Webhook.** Flutterwave calls the webhook URL from its servers, which is why a tunnel is required locally. If the customer closes the browser before the redirect, the webhook (or an administrator's **Re-verify payment**) still completes the order.

Each tunnel restart may produce a new host name; update the webhook URL in the dashboard when that happens.

Test cards, PINs and OTPs for the hosted payment page are listed on Flutterwave's official *Testing* page: https://developer.flutterwave.com/docs/testing (use a card from the "Successful Payments" table for a successful payment). Test cards only work with test-mode keys.

**Payouts in test mode.** Flutterwave Transfers may need to be enabled on the account before `POST /v3/transfers` succeeds. If transfers are not available, administrators can use **Mark as paid manually**.

### 7.2.3 Checking the webhook endpoint

```bash
# Rejected: wrong signature (expect HTTP 401)
curl -i -X POST http://localhost:3000/api/webhooks/flutterwave \
  -H "Content-Type: application/json" -H "verif-hash: wrong" \
  -d '{"event":"charge.completed","data":{"id":1,"tx_ref":"x"}}'

# Accepted signature, unknown event (expect HTTP 200 {"received":true,"ignored":"test.event"})
curl -i -X POST http://localhost:3000/api/webhooks/flutterwave \
  -H "Content-Type: application/json" -H "verif-hash: $FLW_SECRET_HASH" \
  -d '{"event":"test.event","data":{}}'
```

---

## 7.3 Running the Tests

```bash
# Unit tests (pure functions; no database needed)
pnpm test:unit

# Integration tests (services against PostgreSQL; containers must be running)
pnpm test:integration

# Both Vitest projects
pnpm test

# End-to-end tests against the running dev server (install the browser once)
pnpm exec playwright install chromium
pnpm db:seed
pnpm exec playwright test --project=e2e
```

- **Integration tests** use the `voltmart_test` database named by `TEST_DATABASE_URL`. A global setup applies the migrations automatically (`prisma migrate deploy`), every test starts from empty tables, and the harness refuses any database whose name does not contain "test", so development data can never be erased. Payments use the simulator; Flutterwave is never contacted.
- **End-to-end tests** run in Chromium against `http://localhost:3000` (Playwright starts `pnpm dev` if no server is running) with the seeded database and `PAYMENTS_SIMULATED=true`. They change data, so re-seed before each run (`pnpm db:seed && pnpm test:e2e`). `pnpm test:e2e` runs only the `e2e` project, so it never overwrites the documentation screenshots.
- **User-manual screenshots** are produced by the `docs` project (`tests/e2e/screenshots.spec.ts`, 1440 × 900, light theme and reduced motion, plus three dark-theme screens) and saved to `docs/screenshots/`:

  ```bash
  pnpm db:seed
  pnpm docs:screenshots
  pnpm db:seed   # restore clean demonstration data
  ```

- Playwright reports and traces are written to `playwright-report/` and `test-results/` (both ignored by Git).
- Static checks: `pnpm lint`, `pnpm typecheck` and `pnpm build`.

The test strategy, test cases and results are described in [05-testing.md](05-testing.md).

---

## 7.4 Rendering the Documentation Diagrams

Every Mermaid diagram in these documents is also stored as a standalone file in `docs/diagrams/*.mmd`. To render them all to PNG images in `docs/diagrams/png/`:

```bash
pnpm docs:diagrams
# or selected diagrams only
pnpm docs:diagrams erd-full 'seq-*'
```

The script (`scripts/render-diagrams.mjs`) runs the Mermaid CLI (`@mermaid-js/mermaid-cli`, pinned to version 12.2.0) through `npx`, so no project dependency is added. The first run downloads the CLI and a headless Chromium and therefore needs internet access and Node.js 22.13 or later. Diagrams are rendered at their natural size on a white background; set `MERMAID_SCALE=2` for sharper images, `MERMAID_SIZE=1600` to fit each image within 1,600 pixels, or `MERMAID_NO_SANDBOX=1` when running inside a container that does not allow the Chromium sandbox.

---

## 7.5 Production Deployment (Vercel + Neon + Vercel Blob)

The repository is ready for Vercel: `vercel.json` sets the build command to `pnpm run vercel-build`, which on every deployment

1. applies pending database migrations (`prisma migrate deploy`, over the direct connection `DATABASE_URL_UNPOOLED`),
2. runs the **production bootstrap** (`prisma/bootstrap.ts`), which creates any missing platform settings, the standard category tree with specification templates, the brands, and the first administrator from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. It only creates what is missing and never modifies or deletes existing data, so it is safe on every deploy;
3. loads demonstration data **only** when `SEED_DEMO_DATA=true` is set (§7.5.6), and otherwise does nothing;
4. builds the application (`next build`).

The destructive development seed (`pnpm db:seed`) never runs in production: it refuses a production or non-local database unless `ALLOW_DEMO_SEED=true` is set explicitly.

### 7.5.1 Import the project

1. Push the repository to GitHub and import it at https://vercel.com/new. Vercel detects Next.js and pnpm; leave the framework settings as detected (the build command comes from `vercel.json`).
2. Functions run in London (`lhr1`, set in `vercel.json`), the closest Vercel region to Nigeria with good connectivity. Create the database in the same region (next step).

### 7.5.2 Database: Neon Postgres (Vercel Marketplace)

1. In the Vercel project open **Storage → Create Database → Neon (Serverless Postgres)**. Choose the region **AWS Europe West 2 (London)** and connect it to the project for all environments.
2. The integration adds the connection variables automatically, including `DATABASE_URL` (pooled; used by the application at runtime) and `DATABASE_URL_UNPOOLED` (direct; used by migrations). No manual copying is needed.
3. Neon can create a separate database branch for each preview deployment, so pull-request previews never touch production data.

### 7.5.3 Images: Vercel Blob

Serverless functions have a read-only file system, so uploaded product photos and store logos must go to object storage.

1. In the Vercel project open **Storage → Create → Blob** and connect the store to the project. This adds `BLOB_READ_WRITE_TOKEN`.
2. Leave `STORAGE_DRIVER` empty: the application switches to Vercel Blob automatically when the token is present (`next.config.ts` already allows `*.public.blob.vercel-storage.com` images).
3. Photos are resized to at most 1600 px and converted to WebP in the browser before upload (`src/lib/client-image.ts`), which keeps every form submission within Vercel's 4.5 MB request limit.

Cloudinary remains available as an alternative (`STORAGE_DRIVER="cloudinary"` plus the three `CLOUDINARY_*` variables).

### 7.5.4 Environment variables

Add these under **Settings → Environment Variables** (Production, and Preview if desired):

```dotenv
BETTER_AUTH_SECRET="<output of: openssl rand -base64 32>"
ADMIN_EMAIL="you@agatesedge.com"
ADMIN_PASSWORD="<a strong password, 8+ characters>"
ADMIN_NAME="Agatesedge Admin"
PAYMENTS_SIMULATED="true"            # demo first; set "false" with real Flutterwave keys before taking orders
SEED_DEMO_DATA="true"                # optional, for a demonstration: fills an EMPTY store with demo data (§7.5.6)
FLW_SECRET_KEY="FLWSECK_TEST-..."     # Flutterwave (test keys first, live keys after approval)
FLW_SECRET_HASH="<random secret hash>"
# Optional
APP_URL="https://shop.agatesedge.com" # only when using a custom domain
SMTP_HOST="..."  SMTP_PORT="587"  SMTP_USER="..."  SMTP_PASS="..."
EMAIL_FROM="Agatesedge <no-reply@agatesedge.com>"
```

`APP_URL` and `BETTER_AUTH_URL` can be omitted on Vercel: the application uses the production domain for production deployments and each deployment's own URL for previews, and trusts those origins for sign-in (`src/lib/env.ts`, `src/lib/auth.ts`).

### 7.5.5 Deploy and verify

1. Deploy (push to `main`, or click **Redeploy**). The build log shows the migration step and a line such as
   `[bootstrap] settings ok · categories +52 · brands +47 · created admin you@agatesedge.com`.
2. Open `https://<your-domain>/api/health`. A healthy deployment returns HTTP 200 with `"database": "ok"`, the category count, and which integrations are active (payments, storage, email). It never shows secrets.
3. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, review **Admin → Settings** (commission, hold period, shipping fee, minimum payout), then invite vendors to apply at `/sell`.
4. When switching to real payments, set `PAYMENTS_SIMULATED="false"`, add the Flutterwave keys, and in the Flutterwave dashboard set the webhook URL to `https://<your-domain>/api/webhooks/flutterwave` with the same secret hash. While the simulator is on, every storefront page shows a "Test mode" banner.

### 7.5.6 Demonstration data on the live site

A new deployment starts with an empty catalogue. For a presentation or project defence, the live site can be filled with the same demonstration data used in development (10 approved stores including 4 service providers, 105 products with photos, 18 services, 32 orders, 21 service requests, reviews and payouts), without touching your real administrator account:

1. Set `SEED_DEMO_DATA="true"` and `PAYMENTS_SIMULATED="true"` in **Settings → Environment Variables**, then **Redeploy**. The build log shows `[demo] demo data loaded`.
2. Sign in with your own `ADMIN_EMAIL` account: the admin dashboard, orders, payouts and audit log now contain data. No demo administrator is created.
3. The sign-in page offers the demo **Customer**, **Vendor** and **Engineer** logins (password `Password123!`) so visitors can try the customer and vendor areas and the services workflow. Anyone can use them, so treat everything they can see as public.

The data is added only to a store that has **no products and no orders yet**; later deployments print `[demo] skipped` and change nothing, so real data is never overwritten. If loading fails half-way, the partial data is removed and the next deployment tries again.

**Before real launch**, set `SEED_DEMO_DATA="remove"` and redeploy. This deletes every `@demo.test` account with its stores, products, services, service requests, payouts and ledger entries, and every order placed by a demo customer or containing a demo product (those are test orders). Service requests that real customers sent to demo providers are removed with the demo store. Real accounts, categories, brands and platform settings are kept. Afterwards delete the variable (or set it to `false`). Outside Vercel the same steps are `SEED_DEMO_DATA=true pnpm db:showcase` and `SEED_DEMO_DATA=remove pnpm db:showcase`.

### 7.5.7 Email

Use any SMTP relay (for example the SMTP service of a transactional email provider). Set `SMTP_HOST`, `SMTP_PORT` (587 for STARTTLS or 465 for implicit TLS), `SMTP_USER`, `SMTP_PASS` and an `EMAIL_FROM` address on a domain the provider may send for. If `SMTP_HOST` is empty, emails are skipped and in-app notifications still work.

### 7.5.8 Releasing new versions

1. Create schema changes in development with `pnpm db:migrate` and commit the generated migration.
2. Push. The next deployment applies the migration automatically before building; Vercel keeps previous deployments for instant rollback.

### 7.5.9 Self-hosting alternative

Agatesedge also runs on any server with Node.js 22 and PostgreSQL 16: set the environment variables, then run `pnpm install`, `pnpm db:deploy`, `pnpm db:bootstrap`, `pnpm build` and `pnpm start` behind an HTTPS reverse proxy. With a persistent disk, `STORAGE_DRIVER="local"` works: images are saved to `UPLOAD_DIR` (default `uploads/` in the project folder) and served at `/media/…`; persist and back up that directory.

### 7.5.10 Production checklist

| Check | Why |
|---|---|
| `/api/health` returns `"database": "ok"` | Confirms the backend can reach Neon. |
| `PAYMENTS_SIMULATED` is `false` before real customers | The simulator lets anyone mark orders as paid (a banner warns while it is on). |
| `BETTER_AUTH_SECRET` is a new, long random value | It signs session cookies. |
| A Vercel Blob store (or Cloudinary) is connected | Without it, image uploads are refused on Vercel. |
| `FLW_SECRET_HASH` matches the Flutterwave webhook setting | Otherwise every webhook is rejected with HTTP 401. |
| `ADMIN_PASSWORD` is strong (and may be removed after the first deploy) | The admin account controls payouts. |
| Neon backups / point-in-time restore enabled | Orders and ledgers are financial records. |
| Platform settings reviewed in `/admin/settings` | Commission, hold period, shipping and minimum payout. |
| Demo data removed (`SEED_DEMO_DATA="remove"`, redeploy, then delete the variable) | Removes the demo stores, test orders and the public demo logins (§7.5.6). |

---

## 7.6 Environment Variable Reference

| Variable | Required | Example / default | Description |
|---|---|---|---|
| `APP_URL` | No on Vercel | `http://localhost:3000` | Public base URL. Used for the Flutterwave redirect URL, email links and the simulator. On Vercel it defaults to the production domain (production) or the deployment URL (previews); set it for a custom domain. |
| `DATABASE_URL` | Yes | `postgresql://voltmart:voltmart@localhost:5433/voltmart?schema=public` | PostgreSQL connection string used by the application (pooled on Neon; added automatically by the Neon integration). |
| `DATABASE_URL_UNPOOLED` | On Neon (automatic) | — | Direct connection used by `prisma migrate` and the bootstrap. Falls back to `DATABASE_URL`. |
| `DB_POOL_MAX` | No | `3` on Vercel, `10` locally | Maximum connections per server instance. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | For the first deploy | — | First administrator created by `pnpm db:bootstrap` (runs on every Vercel build). Never overwrites an existing account. |
| `ALLOW_DEMO_SEED` | No | (unset) | Must be `true` to run the demo seed against a non-local database (it erases all data). |
| `SEED_DEMO_DATA` | No | (unset) | Live-site demonstration data, applied on each Vercel build (§7.5.6). `true` fills an empty store with demo stores, products, orders, services and service requests (never a demo admin); `remove` deletes all demo accounts and their data; unset or `false` does nothing. |
| `TEST_DATABASE_URL` | For integration tests | `postgresql://voltmart:voltmart@localhost:5433/voltmart_test?schema=public` | Separate database for the integration test suite. |
| `BETTER_AUTH_SECRET` | Yes | (32+ random bytes, base64) | Secret used by Better Auth to sign session cookies and tokens. Generate with `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | No | `http://localhost:3000` | Base URL of the authentication server. Defaults to the app URL; Vercel deployment URLs are trusted automatically. |
| `FLW_SECRET_KEY` | Yes, unless simulated | `FLWSECK_TEST-...` | Flutterwave secret key used for all API calls (server-side only). |
| `FLW_SECRET_HASH` | Yes, unless simulated | (random string) | Shared secret that Flutterwave sends in the `verif-hash` header of webhooks. |
| `FLW_BASE_URL` | No | `https://api.flutterwave.com/v3` | Flutterwave API base URL. Default as shown. |
| `PAYMENTS_SIMULATED` | No | `false` | `true` replaces Flutterwave with the built-in simulator. Never `true` in production. |
| `SMTP_HOST` | No | `localhost` | SMTP server. If empty, emails are not sent. |
| `SMTP_PORT` | No | `1025` | SMTP port (Mailpit uses 1025; 465 enables implicit TLS). |
| `SMTP_USER`, `SMTP_PASS` | No | (empty) | SMTP credentials; authentication is used only when `SMTP_USER` is set. |
| `EMAIL_FROM` | No | `Agatesedge <no-reply@agatesedge.test>` | Sender address of transactional emails. |
| `STORAGE_DRIVER` | No | (auto) | `local`, `vercel-blob` or `cloudinary`. When empty: Vercel Blob if `BLOB_READ_WRITE_TOKEN` is set, otherwise local disk (`UPLOAD_DIR`; refused on Vercel). |
| `BLOB_READ_WRITE_TOKEN` | On Vercel (automatic) | — | Added when a Vercel Blob store is connected to the project. |
| `UPLOAD_DIR` | No | `uploads/` | Folder for the local storage driver (self-hosting); files are served at `/media/<folder>/<file>`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | When `STORAGE_DRIVER=cloudinary` | (from the Cloudinary dashboard) | Credentials for signed image uploads. |
| `NODE_ENV` | Set automatically | `development` / `production` | Enables authentication rate limiting and reduces logging in production. |
| `MERMAID_CLI_VERSION`, `MERMAID_SCALE`, `MERMAID_SIZE`, `MERMAID_NO_SANDBOX` | No | — | Options for `pnpm docs:diagrams` only (§7.4). |
