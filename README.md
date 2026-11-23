# Agatesedge — Integrated E-Commerce Marketplace & Vendor Management System

<p align="center"><img src="public/brand/agatesedge-logo.png" alt="Agatesedge — Electrical & Construction Engineering" width="260"></p>

Agatesedge is a web-based, multi-vendor marketplace for **electrical supplies, computer networking, phones, laptops, solar and accessories**, built for the Nigerian market by Agatesedge Electrical & Construction Engineering. Customers buy from many verified vendors in **one cart and one payment**, and can hire engineers for installation and repair work; vendors manage their store, inventory, orders, earnings and payouts, and can offer services and answer job requests; administrators govern vendors, the catalogue, services, commissions, refunds and payouts.

> Final-year project: *Design and Implementation of an Integrated Web-Based E-Commerce Marketplace and Vendor Management System*. Design documentation (requirements, architecture, ERD, UML, testing, user manual, deployment) lives in [`docs/`](docs/README.md).

## Features

| Customers | Vendors | Administrators |
|---|---|---|
| Browse by category, search, filter by brand / price / condition / rating / stock | Apply to sell (bank account verified via Flutterwave) | Dashboard: GMV, commission, sales charts, top vendors & categories |
| Product pages with spec tables, image gallery, verified reviews | Dashboard: sales chart, KPIs, top products, low-stock alerts | Approve / reject / suspend vendors, per-vendor commission |
| Multi-vendor cart split into one shipment per seller | Product CRUD with category-specific specs and image upload | Moderate products, feature products, hide reviews |
| Checkout with Flutterwave (card, transfer, USSD) | Inventory management with inline stock editing | Categories (with spec templates) and brands |
| Order tracking per shipment, confirm delivery, write reviews | Order queue: ship (courier + tracking), deliver, cancel | Orders: cancel shipments, record refunds, re-verify payments |
| Wishlist, address book, in-app + email notifications | Earnings ledger (held vs available), payout requests | Payout approval via Flutterwave Transfers or manual |
| | Reply to reviews, store profile & bank settings | Users (roles, bans), platform settings, audit log |
| Hire an engineer: find services by category and state, send a request, discuss and accept the quote, review the job | Offer services (fixed, starting or quoted price; states covered); quote, message, decline or complete requests | Suspend or reinstate services; oversee all service requests |

**Engineering highlights**
- **Payment integrity** — redirect and webhook both call one idempotent `confirmPayment`; every payment is re-verified with Flutterwave (status, amount, currency); webhooks are authenticated with `verif-hash`.
- **No overselling** — stock is decremented with a conditional update (`stockQty >= qty`) inside the payment transaction.
- **Vendor wallet** — double-entry style ledger; earnings are held until delivery + a configurable hold period; payout requests reserve funds under a row lock (`SELECT … FOR UPDATE`).
- **Exact money** — all amounts are integer kobo, rates are basis points.
- **Defence-in-depth RBAC** — optimistic redirect in `src/proxy.ts`, role checks in every page and Server Action, ownership checks in services.
- **Next.js 16 Cache Components** — static shells with streamed, Suspense-wrapped dynamic content; `use cache` + cache tags for catalogue data.

## Tech stack

Next.js 16 (App Router, React 19 Server Components & Server Actions) · TypeScript · PostgreSQL 16 · Prisma 7 · Better Auth · Tailwind CSS v4 + shadcn/ui · Zod · Recharts · Flutterwave v3 · Nodemailer (Mailpit in dev) · Vitest · Playwright · Docker Compose.

## Getting started

Prerequisites: Node.js 22+, pnpm 9+, Docker.

```bash
cp .env.example .env            # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
docker compose up -d            # PostgreSQL on :5433, Mailpit on :8025
pnpm install                    # also generates the Prisma client
pnpm db:migrate                 # apply migrations
pnpm db:seed                    # demo data: 11 vendors (4 service providers), 105 products, 18 services,
                                # 32 orders, 21 service requests, reviews, payouts
pnpm dev                        # http://localhost:3000
```

### Demo accounts (password `Password123!`)

| Email | Role |
|---|---|
| `customer@demo.test` | Customer (also `tunde@`, `aisha@`, `emeka@`, `funke@`, `ibrahim@demo.test`) |
| `vendor1@demo.test` | Vendor — Gadget Hub Lagos (`vendor2`–`vendor4` own the other stores) |
| `vendor6@demo.test` / `vendor7@demo.test` | Vendors — Sparkline Electricals (electrical) and NetCore Networks (networking) |
| `vendor8@demo.test` | Service provider: Brightline Electrical Services ("Engineer" on the sign-in page), with requests at every stage; `vendor9`–`vendor11` are the solar, CCTV and cooling providers |
| `vendor5@demo.test` | Pending vendor application (approve it as admin) |
| `admin@demo.test` | Administrator |

Emails (order confirmations, shipping updates, payouts) are captured by Mailpit at <http://localhost:8025>.

The demo products use real photos from Wikimedia Commons (CC0, public domain, CC BY and CC BY-SA), stored in `public/seed/photos/`. They show the type of product and are not always the exact model. Every photo, including the home page and category pictures in `public/images/`, is credited on the `/credits` page linked from the footer (data in `src/content/image-credits.json`). Replace them with your own product photography before launch if you prefer.

### Payments

- **Simulated (default in `.env`)** — `PAYMENTS_SIMULATED="true"` replaces Flutterwave's hosted page with a local test screen (`/checkout/simulate`) that redirects to the same callback, so verification, fulfilment and the vendor ledger run exactly as in production.
- **Flutterwave test mode** — set `PAYMENTS_SIMULATED="false"` and add your **test** secret key (`FLW_SECRET_KEY`) plus a secret hash of your choice (`FLW_SECRET_HASH`, also entered in the Flutterwave dashboard webhook settings). Point the webhook to `https://<your-tunnel>/api/webhooks/flutterwave` (e.g. `cloudflared tunnel --url http://localhost:3000`). Pay with Flutterwave's official test cards. Simulated payments can never be confirmed once the simulator is switched off. See [`docs/07-deployment.md`](docs/07-deployment.md).

## Deploying to Vercel (Neon Postgres + Vercel Blob)

The app, its API and its database all run on Vercel; the build is configured in `vercel.json`.

1. Import the GitHub repository at <https://vercel.com/new> (framework: Next.js, detected automatically).
2. **Storage → Create Database → Neon** (region: AWS Europe West 2 / London, to match the `lhr1` functions). This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. **Storage → Create → Blob** and connect it. This adds `BLOB_READ_WRITE_TOKEN` for product images.
4. **Settings → Environment Variables**: `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `PAYMENTS_SIMULATED` (`true` for a demo, `false` with real Flutterwave keys: `FLW_SECRET_KEY`, `FLW_SECRET_HASH`). Optional: `APP_URL` for a custom domain, `SMTP_*` for email.
5. Deploy. Each build runs `prisma migrate deploy` → `prisma/bootstrap.ts` (creates missing settings, categories, brands and the first admin; never touches existing data) → `next build`.
6. Open `https://<your-app>/api/health`: `"database": "ok"` confirms the backend and database are connected. Then sign in with `ADMIN_EMAIL`.

The live database starts clean (no demo data). For a demonstration, set `SEED_DEMO_DATA=true` (with `PAYMENTS_SIMULATED=true`) and redeploy to fill the empty store with the demo stores, products, orders, services and service requests; your own admin account stays the only admin. Set it to `remove` before real launch. Full guide and production checklist: [`docs/07-deployment.md`](docs/07-deployment.md#75-production-deployment-vercel--neon--vercel-blob).

## Limits and known gaps

- Single amounts (product price, order total, payout request) are capped at **₦20,000,000** because money columns are 32-bit integers; totals and reports use 64-bit SQL aggregates. Raising the cap means migrating money columns to `BIGINT`.
- Not yet implemented: password reset & email verification, automated refunds (refunds are issued in the Flutterwave dashboard and recorded in the admin console), product variants, coupons, live courier rates.
- Before going live, confirm with Flutterwave (and legal counsel) that collecting payments and paying vendors later suits your licence, or switch to Flutterwave split payments/subaccounts.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Run / build / serve the app |
| `pnpm typecheck` / `pnpm lint` | Type checking (with route typegen) and ESLint |
| `pnpm db:migrate` / `pnpm db:seed` / `pnpm db:reset` / `pnpm db:studio` | Database lifecycle (the demo seed refuses to run against a production or non-local database) |
| `pnpm db:bootstrap` | Production-safe setup: settings, categories, brands and the first admin (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) |
| `pnpm vercel-build` | What Vercel runs: preflight → migrations → bootstrap → demo data if `SEED_DEMO_DATA` is set → build |
| `pnpm test:unit` | Unit tests (pure domain logic) |
| `pnpm test:integration` | Service tests against the `voltmart_test` database |
| `pnpm test:e2e` | Playwright browser tests (run `pnpm db:seed` first) |
| `pnpm test:e2e:fresh` | Launch-day test: empty database → Vercel build steps → production server → sign-up, vendor approval, listing, purchase, webhook, fulfilment, review, payout, emails |
| `pnpm docs:screenshots` | Regenerate the user-manual screenshots in `docs/screenshots` |
| `pnpm docs:diagrams` | Render Mermaid diagrams in `docs/diagrams` to PNG |

## Project structure

```
prisma/                 schema, migrations, seed (demo photos in public/seed/photos)
src/app/(storefront)/   public shop, services, cart, checkout, customer account, /sell
src/app/(auth)/         sign-in, sign-up
src/app/vendor/         vendor center
src/app/admin/          admin console
src/app/api/            Better Auth, Flutterwave callback + webhook
src/server/domain/      pure business rules (pricing, order and service-request state machines, ledger, specs)
src/server/services/    business services (Prisma)
src/server/actions/     Server Actions (auth → validate → service → refresh)
src/server/queries/     cached read models (`use cache`)
src/lib/                auth, RBAC, Flutterwave gateway, money, storage, email, validators
src/components/         UI (shadcn/ui primitives, shared, storefront, vendor, admin, charts)
tests/                  unit, integration, e2e
docs/                   academic design documentation
```
# agatesedge
