# 2. System Architecture

This document describes the architectural style of Agatesedge, the responsibilities of each layer, how a request travels through the system, how the system is deployed, why each technology was chosen, and how security is designed into each layer. Diagrams are written in Mermaid; standalone copies are in [`diagrams/`](diagrams/) and rendered PNGs in `diagrams/png/`.

---

## 2.1 Architectural Style

Agatesedge is a **layered (n-tier) modular monolith** built on the Next.js App Router. A single deployable application contains the user interface, the request controllers, the business logic and the data access code, organised into strict layers in which each layer depends only on the layers below it.

The style was chosen for the following reasons:

1. **Appropriate complexity.** The system has one team, one database and strongly related business processes (an order touches stock, payment, ledger and notifications in one transaction). A monolith keeps these operations inside a single ACID database transaction, which a microservice decomposition would have to replace with distributed sagas.
2. **Separation of concerns.** Layering isolates presentation from business rules, so the same service function (for example `markDelivered`) is reused by the vendor, customer and administrator interfaces with only the actor changing.
3. **Testability.** Pure domain functions (pricing, state machine, ledger arithmetic) can be unit tested without a database, and services can be integration tested against a real PostgreSQL database with the payment gateway replaced by a simulator.
4. **Explainability.** Each layer maps to a directory, which makes the design easy to trace from a diagram to code.

### 2.1.1 Layers and responsibilities

| # | Layer | Location | Responsibility | May call |
|---|---|---|---|---|
| 1 | Presentation | `src/app/**/page.tsx`, `layout.tsx`, `src/components/**` | React Server Components render pages on the server; Client Components handle interactivity (forms with `useActionState`, charts, menus). No business rules. | Controllers (by submitting forms), cached read models, read-only service queries |
| 2 | Controllers | `src/server/actions/*.ts` (Server Actions), `src/app/api/**/route.ts` (Route Handlers), `src/proxy.ts` | Authenticate and authorise the caller, validate input with Zod, call one service function, invalidate caches, return a uniform `ActionResult` or HTTP response. Deliberately thin. | Services, `src/lib/rbac.ts`, validators |
| 3 | Services | `src/server/services/*.service.ts` | Business use cases: checkout, payment confirmation, fulfilment, ledger, payouts, onboarding, moderation, analytics, services (listings and requests), notifications, audit. Own the database transactions and resource-ownership checks. | Domain, data access, infrastructure adapters, other services |
| 4 | Domain | `src/server/domain/*.ts` | Pure, deterministic business rules with no I/O: order splitting and commission (`pricing.ts`), shipment state machine and order-status derivation (`order-state.ts`), wallet arithmetic and payout validation (`ledger.ts`), specification templates (`specs.ts`), service request state machine (`service-request.ts`). | `src/lib/money.ts`, `src/lib/errors.ts` only |
| 5 | Data access | `src/lib/db.ts`, `src/generated/prisma` | A single shared Prisma Client (Prisma 7 with the `@prisma/adapter-pg` driver adapter); exposes the transaction client type `Tx` so services can compose operations inside one transaction. | PostgreSQL |
| 6 | Database | PostgreSQL 16 | Persistent state, constraints, indexes, row locks. | — |
| — | Infrastructure adapters | `src/lib/flutterwave.ts`, `email.ts`, `storage.ts`, `auth.ts` | Wrap external systems behind small interfaces (`PaymentGateway`, `sendEmail`, `saveImage`, Better Auth). | External services |

The **dependency rule** is that arrows point downwards only. The domain layer imports nothing that performs I/O, which is why it can be documented directly as UML state diagrams and tested in isolation.

### 2.1.2 Architecture diagram

<!-- diagram: architecture-layers -->
```mermaid
flowchart TB
  subgraph Client["Client tier (web browser)"]
    HTML["Server-rendered HTML and RSC payload"]
    CC["Client Components<br/>forms, cart controls, filters, charts"]
  end

  subgraph App["Next.js 16 application (Node.js runtime)"]
    Proxy["proxy.ts<br/>optimistic session-cookie check"]
    subgraph L1["1. Presentation layer"]
      Pages["RSC pages and layouts<br/>storefront, /account, /vendor, /admin"]
      Cached["Cached read models<br/>'use cache' + cacheTag"]
    end
    subgraph L2["2. Controller layer"]
      Actions["Server Actions<br/>auth, shop, vendor, admin, services"]
      Routes["Route Handlers<br/>/api/auth, /api/payments/flutterwave/callback,<br/>/api/webhooks/flutterwave"]
      RBAC["rbac.ts + Zod validators"]
    end
    subgraph L3["3. Service layer"]
      S1["catalog, cart, wishlist, address"]
      S2["order, payment, ledger, payout"]
      S3["vendor, product, review"]
      S4["admin, analytics, settings"]
      S5["notification, audit"]
      S6["service-listing, service-request"]
    end
    subgraph L4["4. Domain layer (pure functions)"]
      D1["pricing.ts"]
      D2["order-state.ts"]
      D3["ledger.ts"]
      D4["specs.ts"]
      D5["service-request.ts"]
    end
    subgraph L5["5. Data access and adapters"]
      Prisma["Prisma Client 7<br/>adapter-pg"]
      Auth["Better Auth<br/>+ admin plugin"]
      Gw["PaymentGateway<br/>Flutterwave or Simulated"]
      Mail["email.ts<br/>Nodemailer"]
      Store["storage.ts<br/>local, Vercel Blob or Cloudinary"]
    end
  end

  PG[("PostgreSQL 16")]
  FLW["Flutterwave API v3"]
  SMTP["SMTP server<br/>Mailpit in development"]
  OBJ["Object storage<br/>Vercel Blob, Cloudinary or local uploads/"]

  CC -->|"form submit (POST)"| Actions
  HTML -->|"GET"| Proxy
  Proxy --> Pages
  Pages --> Cached
  Actions --> RBAC
  Routes --> RBAC
  RBAC --> Auth
  L1 -->|"read queries"| L3
  L2 -->|"one use case per call"| L3
  L3 -->|"pure business rules"| L4
  L3 --> Prisma
  L3 --> Gw
  L3 --> Mail
  Actions --> Store
  Auth --> Prisma
  Prisma --> PG
  Gw --> FLW
  Mail --> SMTP
  Store --> OBJ
  FLW -->|"webhook + redirect"| Routes
```

*Figure 2.1 – Layered architecture of Agatesedge.*

### 2.1.3 Source-code organisation

```
src/
  app/                     Presentation: routes (App Router)
    (storefront)/          Public shop and customer account pages
    (auth)/                Sign-in and sign-up
    vendor/                Vendor Center (dashboard, products, orders, ...)
    admin/                 Administration console
    api/                   Route Handlers (auth, payment callback, webhook)
  components/              UI components (shadcn/ui primitives, storefront, dashboard, charts)
  proxy.ts                 Optimistic route protection (Next.js 16 Proxy)
  lib/                     Cross-cutting infrastructure: auth, rbac, db, money, flutterwave,
                           email, storage, env, errors, format, validators/
  server/
    actions/               Controllers (Server Actions)
    services/              Business logic
    domain/                Pure business rules
    queries/cached.ts      Cached read models
prisma/                    Schema, migrations, seed
```

### 2.1.4 Route map

The table lists every page and Route Handler in `src/app`. Route groups in parentheses, such as `(storefront)`, organise files and shared layouts without appearing in the URL.

| Area | Route | Purpose | Access |
|---|---|---|---|
| Storefront | `/` | Home: category menu, main banner and promotions, service strip, photo category tiles, product rails (featured, price drops, best sellers, new in stock) | Public |
| | `/products` | Catalogue with keyword search (`?q=`), filters, sorting and pagination | Public |
| | `/category/[slug]` | Category listing including its sub-categories | Public |
| | `/products/[slug]` | Product detail: gallery, specifications, vendor, reviews, related products | Public |
| | `/stores/[slug]` | Vendor storefront, with the store's services above its products | Public |
| | `/services` | Services directory: category tiles, category chips, state filter, keyword search (`?category=`, `?state=`, `?q=`) | Public |
| | `/services/[slug]` | Service detail: price, duration, states covered, description, reviews, provider profile and the request form | Public page; requesting requires sign-in |
| | `/sell` | Vendor application form, or the application/store status for existing applicants | Public page; applying requires sign-in |
| | `/cart` | Shopping cart | Signed in |
| | `/checkout` | Address selection, per-vendor shipment summary, payment | Signed in |
| | `/checkout/simulate` | Offline payment simulator (only used when `PAYMENTS_SIMULATED=true`) | Signed in |
| | `/checkout/result` | Payment outcome page after the gateway redirect | Signed in |
| Customer account | `/account` | Redirects to `/account/orders` | Signed in |
| | `/account/orders`, `/account/orders/[id]` | Order history; order detail with shipment tracking, delivery confirmation and reviews | Signed in |
| | `/account/services`, `/account/services/[id]` | Service requests; request detail with progress, quote, accept, cancel, message thread and review | Signed in |
| | `/account/wishlist` | Saved products | Signed in |
| | `/account/addresses` | Address book | Signed in |
| | `/account/notifications` | In-app notifications | Signed in |
| | `/account/profile` | Name and account type | Signed in |
| Auth | `/sign-in`, `/sign-up` | Authentication | Public |
| | `/forbidden` | Access-denied page | Public |
| Vendor Center | `/vendor` | Dashboard | `vendor` with an `APPROVED` store |
| | `/vendor/products`, `/vendor/products/new`, `/vendor/products/[id]` | Product list, create, edit (with archive and delete) | `vendor` |
| | `/vendor/inventory` | Stock levels with a low-stock filter and quick stock edit | `vendor` |
| | `/vendor/orders`, `/vendor/orders/[id]` | Order queue; shipment detail with ship, deliver and cancel actions | `vendor` |
| | `/vendor/earnings` | Ledger entries and balances | `vendor` |
| | `/vendor/payouts` | Payout request form and history | `vendor` |
| | `/vendor/reviews` | Reviews of the vendor's products and replies | `vendor` |
| | `/vendor/services`, `/vendor/services/new`, `/vendor/services/[id]` | Service list, create, edit (with pause, resume and delete) | `vendor` |
| | `/vendor/service-requests`, `/vendor/service-requests/[id]` | Service request inbox; request detail with quote, decline, cancel, complete and message thread | `vendor` |
| | `/vendor/settings` | Store profile (including years of experience and qualifications) and payout bank account | `vendor` |
| Administration | `/admin` | Marketplace overview dashboard | `admin` |
| | `/admin/vendors`, `/admin/vendors/[id]` | Vendor applications and stores: approve, reject, suspend, reinstate, commission override | `admin` |
| | `/admin/products`, `/admin/products/[id]` | Product moderation (approve, reject, take down) and featuring | `admin` |
| | `/admin/services` | Service listings (suspend, reinstate) and, under `?view=requests`, all service requests | `admin` |
| | `/admin/categories`, `/admin/brands` | Catalogue structure and specification templates | `admin` |
| | `/admin/reviews` | Review moderation (hide and unhide) | `admin` |
| | `/admin/orders`, `/admin/orders/[id]` | Order oversight: payments, shipments, cancellations, refunds, payment re-verification | `admin` |
| | `/admin/payouts` | Payout processing | `admin` |
| | `/admin/users` | Users, roles and bans | `admin` |
| | `/admin/settings` | Platform settings | `admin` |
| | `/admin/audit-log` | Audit log | `admin` |
| API | `/api/auth/[...all]` | Better Auth endpoints (sign-in, sign-up, session, admin plugin) | Public (rate limited in production) |
| | `/api/payments/flutterwave/callback` | Browser redirect after hosted (or simulated) checkout | Public (outcome re-verified) |
| | `/api/webhooks/flutterwave` | Flutterwave webhook (`charge.completed`, `transfer.completed`) | `verif-hash` header |
| | `/api/export/[resource]` | CSV export of a vendor or admin table view (`vendor-products`, `vendor-orders`, `vendor-earnings`, `vendor-payouts`, `admin-vendors`, `admin-products`, `admin-orders`, `admin-payouts`, `admin-users`, `admin-reviews`, `admin-audit`) | Approved vendor (own store only) or `admin` |

---

## 2.2 Request Lifecycle

### 2.2.1 Page render with Partial Prerendering and streaming

`next.config.ts` enables **Cache Components** (`cacheComponents: true`) and **Partial Prefetching** (`partialPrefetching: true`). With Cache Components, every route is rendered using **Partial Prerendering (PPR)**: at build time Next.js prerenders a *static shell* for each route, consisting of everything that does not depend on the request (layout, navigation frame, headings and the fallback UI of each `<Suspense>` boundary). Anything that needs request data (cookies, `searchParams`, the current user) or live database data is placed inside a `<Suspense>` boundary and rendered at request time.

For example, the home page (`src/app/(storefront)/page.tsx`) renders the banner and promotions statically and wraps `CategoryMenu`, `CategoryTiles` and `HomeRails` in `<Suspense>` with skeleton fallbacks. These components first call `connection()` (marking them as request-time work, so the build never needs a database connection) and then read **cached read models** from `src/server/queries/cached.ts`, which are functions marked with the `"use cache"` directive, a `cacheLife` profile and a `cacheTag`:

| Cached function | Lifetime profile | Tag | Invalidated by |
|---|---|---|---|
| `getCachedCategoryTree` | `hours` | `categories` | `updateTag("categories")` in category Server Actions |
| `getCachedHomeRails` | `minutes` | `products` | `updateTag("products")` in product, moderation, featuring, vendor approval and suspension actions; `revalidateTag("products", "max")` after every confirmed payment (callback and webhook) |
| `getCachedBanks` | `days` | `banks` | Not invalidated; the Nigerian bank list changes rarely |

`updateTag` (allowed only in Server Actions) expires the cache immediately so the acting user sees the change at once. The payment Route Handlers cannot use it, so they call `revalidateTag("products", "max")` through `refreshProductCache()` (`src/server/queries/revalidate.ts`), which marks the data stale with stale-while-revalidate semantics: the next visitor is served the previous version while it is refreshed in the background. The call is best-effort and can never change the outcome of a payment.

Uncached, per-request data (search results, the signed-in user's cart count and notifications in the header) is fetched directly from services inside its own Suspense boundary. With Partial Prefetching, `<Link>` components prefetch the destination route's *App Shell* so that client-side navigations display the shell instantly.

<!-- diagram: seq-page-render -->
```mermaid
sequenceDiagram
  autonumber
  actor U as Customer
  participant B as Browser
  participant E as CDN / edge
  participant X as proxy.ts
  participant R as Next.js RSC renderer
  participant C as use-cache store
  participant S as Service layer
  participant DB as PostgreSQL

  U->>B: Open /products?q=laptop
  B->>E: GET /products?q=laptop
  Note over X: Only /cart, /checkout, /account, /vendor and /admin<br/>are matched by the proxy (session-cookie check)
  E->>R: Forward request
  R-->>B: Flush prerendered static shell immediately<br/>(header frame, headings, Suspense fallbacks)
  R->>R: Await searchParams inside Suspense boundary
  R->>C: getCachedCategoryTree() tag "categories"
  alt Cache hit
    C-->>R: Category tree
  else Cache miss
    C->>S: getCategoryTree()
    S->>DB: SELECT categories (parentId IS NULL, isActive)
    DB-->>S: Rows
    S-->>C: Result stored with cacheLife "hours"
    C-->>R: Category tree
  end
  R->>S: searchProducts(q, filters, sort, page)
  S->>DB: SELECT products WHERE ACTIVE AND vendor APPROVED AND terms ILIKE<br/>ORDER BY ... LIMIT 24 (plus COUNT)
  DB-->>S: Page of products and total
  S-->>R: Result
  R-->>B: Stream RSC chunks that replace the fallbacks
  B->>B: Hydrate Client Components (sort select, filter form)
  B-->>U: Interactive results page
```

*Figure 2.2 – Rendering a catalogue page with Partial Prerendering and streaming.*

### 2.2.2 Server Action mutation

All state changes initiated from the user interface use **Server Actions**. A client form bound with `useActionState` (`src/components/shared/action-form.tsx`) posts `FormData` to the action. Every action follows the same four-step controller pattern:

1. **Authenticate and authorise** with `requireUser`, `requireVendor` or `requireAdmin` (`src/lib/rbac.ts`). Failure redirects to `/sign-in` or `/forbidden`.
2. **Validate** the input with a Zod schema via `parseInput`; on failure the action returns `{ ok: false, error, fieldErrors }` and the form shows inline errors.
3. **Execute** exactly one service function, which performs the business rules and ownership checks inside a database transaction. Expected rule violations are thrown as `AppError` and converted by `runAction` into a user-facing message; unexpected errors are logged and replaced by a generic message, so internal details never reach the browser.
4. **Refresh** caches and the client: `updateTag(tag)` expires tagged cached data with read-your-own-writes semantics, and `refresh()` re-renders the current route on the client. The action returns an `ActionResult`, which the form displays as a toast (or performs a `redirect`).

<!-- diagram: seq-server-action -->
```mermaid
sequenceDiagram
  autonumber
  actor V as Vendor
  participant F as ActionForm (Client Component)
  participant A as shipOrderAction (Server Action)
  participant Z as rbac.ts and Zod
  participant S as order.service shipVendorOrder
  participant D as order-state.ts
  participant DB as PostgreSQL
  participant M as SMTP

  V->>F: Enter carrier and tracking number, submit
  F->>A: POST FormData (Server Action request)
  A->>Z: requireVendor()
  Z->>DB: Load session, user and vendor profile
  alt Not signed in, not a vendor, or store not APPROVED
    Z-->>F: redirect to /sign-in, /forbidden or /sell
  end
  A->>Z: parseInput(shipSchema, form)
  alt Invalid input
    Z-->>F: ok false with fieldErrors
  end
  A->>S: shipVendorOrder(actor, input)
  S->>DB: BEGIN
  S->>DB: Load vendor order and check vendorId equals actor vendor
  S->>D: assertTransition(PROCESSING, SHIPPED)
  S->>DB: UPDATE vendor_order SET SHIPPED WHERE id AND status = current
  S->>DB: INSERT order_event, INSERT notification
  S->>DB: COMMIT
  S--)M: Send "order shipped" email (fire and forget)
  A->>A: refresh()
  A-->>F: ok true with message
  F-->>V: Toast confirmation and refreshed page
```

*Figure 2.3 – Lifecycle of a Server Action mutation (vendor ships an order).*

### 2.2.3 Inbound integration requests

Two Route Handlers accept requests initiated by Flutterwave rather than by a user interface:

- `GET /api/payments/flutterwave/callback` is the browser redirect target after the hosted checkout. Its query string (`status`, `tx_ref`, `transaction_id`) is treated purely as a hint: the handler calls `confirmPayment`, which re-verifies the transaction with Flutterwave, and then redirects the browser to `/checkout/result` with the verified outcome. After a successful confirmation it also marks the product cache stale (`refreshProductCache`), because stock and sales counters have changed.
- `POST /api/webhooks/flutterwave` receives server-to-server events. It authenticates the `verif-hash` header, ignores the payload's claims and dispatches `charge.completed` to `confirmPayment` and `transfer.completed` to `handleTransferWebhook`, both of which re-query Flutterwave. A confirmed charge also marks the product cache stale. Business errors (such as an unknown reference) are acknowledged with HTTP 200 so Flutterwave stops retrying; unexpected errors return HTTP 500 so that delivery is retried.

The detailed message flows are given as sequence diagrams in [04-uml.md](04-uml.md).

---

## 2.3 Deployment Architecture

### 2.3.1 Production deployment

The reference production deployment uses managed, serverless services so that no servers need to be administered:

<!-- diagram: deployment-production -->
```mermaid
flowchart LR
  User["Users<br/>desktop and mobile browsers"]

  subgraph Vercel["Vercel platform"]
    CDN["Edge network / CDN<br/>static assets, prerendered shells"]
    Fn["Serverless Functions (Node.js)<br/>RSC rendering, Server Actions,<br/>Route Handlers, proxy"]
  end

  Neon[("Neon serverless PostgreSQL 16<br/>pooled TLS connection")]
  Cloud["Vercel Blob<br/>product and store images"]
  FLW["Flutterwave API v3<br/>hosted checkout, verify,<br/>banks, account resolve, transfers"]
  SMTP["SMTP relay<br/>transactional email"]

  User -->|"HTTPS"| CDN
  CDN --> Fn
  Fn -->|"pg driver over TLS"| Neon
  Fn -->|"signed upload API"| Cloud
  User -->|"image delivery over HTTPS"| Cloud
  Fn -->|"REST with secret key"| FLW
  User -->|"hosted checkout page"| FLW
  FLW -->|"webhook with verif-hash"| Fn
  FLW -->|"browser redirect to callback"| User
  Fn -->|"SMTP over TLS"| SMTP
```

*Figure 2.4 – Production deployment (Vercel, Neon, Vercel Blob, Flutterwave).*

Key points:

- **Vercel** serves prerendered static shells and static assets from its CDN and runs request-time rendering, Server Actions and Route Handlers as serverless functions. Because the application is stateless (sessions are stored in PostgreSQL), functions scale horizontally without coordination.
- **Neon** provides managed PostgreSQL with connection pooling suitable for serverless clients. Schema changes are applied with `prisma migrate deploy` during release.
- **Vercel Blob** stores uploads in production because serverless file systems are ephemeral; it is selected automatically when `BLOB_READ_WRITE_TOKEN` is present (Cloudinary remains an alternative), and `next.config.ts` allows both as remote image sources. Images are compressed in the browser first so requests stay within Vercel's 4.5 MB body limit.
- **Deployment pipeline**: `vercel.json` runs `pnpm run vercel-build`, which applies migrations over Neon's direct connection, runs the idempotent production bootstrap (settings, category tree, brands, first administrator from environment variables) and then builds. `GET /api/health` reports database reachability and which integrations are active.
- **Flutterwave** must be configured with the production webhook URL and secret hash.

### 2.3.2 Local development deployment

<!-- diagram: deployment-local -->
```mermaid
flowchart LR
  Dev["Developer browser<br/>http://localhost:3000"]

  subgraph Host["Developer machine"]
    Next["next dev (Turbopack)<br/>port 3000"]
    Up["uploads/ (served at /media)<br/>local storage driver"]
    Tun["cloudflared or ngrok tunnel<br/>(only for real webhooks)"]
    subgraph Docker["Docker Compose"]
      PG[("postgres:16-alpine<br/>host port 5433<br/>databases voltmart, voltmart_test")]
      MP["Mailpit<br/>SMTP 1025, web UI 8025"]
    end
  end

  FLW["Flutterwave (test mode)"]

  Dev -->|"HTTP"| Next
  Dev -->|"view captured email :8025"| MP
  Next -->|"TCP 5433"| PG
  Next -->|"SMTP 1025"| MP
  Next --> Up
  Next -->|"REST (test secret key)"| FLW
  FLW -->|"webhook"| Tun
  Tun --> Next
```

*Figure 2.5 – Local development environment.*

When `PAYMENTS_SIMULATED=true`, the Flutterwave box and the tunnel are not needed: the simulated gateway serves its own checkout page inside the application. Setup instructions are in [07-deployment.md](07-deployment.md).

---

## 2.4 Technology Choices and Justification

| Concern | Choice | Alternatives considered | Reason for choice |
|---|---|---|---|
| Web framework | **Next.js 16** (App Router, React 19 Server Components, Server Actions, Cache Components) | Laravel (PHP), Django (Python), Express + separate React SPA | One TypeScript codebase for UI and server logic; Server Components keep database access on the server and send less JavaScript; Server Actions remove the need to hand-write a REST API for every form; Partial Prerendering gives static-site speed with per-request data; first-class Vercel deployment. |
| Language | **TypeScript** (strict) | JavaScript, PHP | Static typing across UI, services and the generated database client catches whole classes of errors (for example, mixing up kobo and naira fields) at compile time. |
| Database | **PostgreSQL 16** | MySQL, MongoDB | Mature ACID transactions and row-level locking (`SELECT ... FOR UPDATE`) needed for money and stock; native enums; `JSONB` for flexible specification data; widely available managed hosting (Neon). A document database would weaken the relational integrity that orders and ledgers need. |
| ORM / data access | **Prisma 7** with `@prisma/adapter-pg` | Drizzle ORM, TypeORM, raw SQL | Declarative schema that doubles as documentation; generated, fully typed client; versioned migrations; interactive transactions; raw SQL escape hatch (used for row locks, column-to-column comparisons and analytics). |
| Authentication | **Better Auth** with the `admin` plugin | Auth.js (NextAuth), Clerk, hand-written sessions | Self-hosted (no per-user fees, data stays in the project database); email/password with secure defaults (scrypt hashing, signed `httpOnly` cookies, rate limiting); the admin plugin adds `role` and ban fields and blocks banned users at sign-in; integrates with Server Actions via `nextCookies()`. |
| Validation | **Zod 4** | Yup, Joi, manual checks | Schemas shared between forms and Server Actions; type inference removes duplicate type declarations; transformations (for example, naira text to integer kobo) are part of the schema. |
| Theming | **next-themes** (class strategy) with CSS custom-property tokens | Hand-written theme context, CSS `prefers-color-scheme` only | Light/dark/system switching without a flash of the wrong theme on load, preference stored per device, OS setting respected by default. |
| Fonts | **next/font** with IBM Plex Sans and IBM Plex Mono | Linking Google Fonts directly | Fonts are self-hosted at build time (no third-party request at runtime, no layout shift) and exposed as CSS variables. |
| UI | **Tailwind CSS v4 + shadcn/ui** (Radix primitives), lucide icons, Sonner toasts | Bootstrap, Material UI | Accessible, unstyled primitives with keyboard and screen-reader support; components are copied into the project and can be adapted; utility CSS keeps styling consistent and the CSS bundle small. |
| Charts | **Recharts** | Chart.js, ECharts | React-native declarative API, adequate for dashboard line and bar charts, integrates with shadcn chart styling. |
| Payments | **Flutterwave v3** (test mode) | Paystack, Interswitch, Stripe | Supports NGN card, bank transfer and USSD in one hosted checkout; provides the bank list, account-name resolution and Transfers APIs needed for vendor onboarding and payouts in a single provider; free test mode. Stripe does not support Nigerian merchant accounts. |
| Email | **Nodemailer** over SMTP; **Mailpit** in development | SendGrid/Mailgun SDKs | Provider-neutral SMTP works with any relay; Mailpit captures all mail locally so emails can be demonstrated without sending real messages. |
| Image storage | Local disk in development; **Vercel Blob** in production (Cloudinary optional) | Amazon S3 | Local storage needs no setup for development; Vercel Blob is provisioned from the Vercel dashboard, injects its own token and serves files from a CDN. |
| Testing | **Vitest** (unit and integration), **Playwright** (end-to-end) | Jest, Cypress | Vitest runs TypeScript natively and fast, and supports separate unit and integration projects; Playwright drives real browsers, supports several user sessions per test and can capture screenshots for the user manual. |
| Local infrastructure | **Docker Compose** | Locally installed PostgreSQL | Reproducible, version-pinned database and mail catcher with a single command; creates the separate test database automatically. |
| Hosting | **Vercel + Neon + Vercel Blob** | VPS with Docker, Render, Railway | Zero server administration, free tiers sufficient for a project demonstration, automatic HTTPS and CDN; the Docker-based local stack remains available as a self-hosting alternative. |

---

## 2.5 Security Design

Security controls are applied in depth: at the edge (proxy), in the controller layer (authorisation and validation), in the service layer (ownership and business rules) and in the database (constraints, conditional updates and row locks).

### 2.5.1 Authentication

- **Mechanism.** Email and password authentication is provided by Better Auth (`src/lib/auth.ts`), mounted at `/api/auth/[...all]`. Passwords must be at least 8 characters (checked by both Better Auth and the Zod sign-up schema).
- **Password storage.** Passwords are hashed with Better Auth's default scrypt-based hashing and stored in the `account.password` column; plain-text passwords are never stored or logged.
- **Sessions.** A successful sign-in creates a row in the `session` table and sets an opaque, signed session token in an `httpOnly`, `SameSite=Lax` cookie (marked `Secure` when served over HTTPS). Being `httpOnly`, the cookie cannot be read by JavaScript, which limits the impact of cross-site scripting; `SameSite=Lax` blocks the cookie on cross-site sub-requests, mitigating cross-site request forgery. Sessions expire after 7 days and their expiry is extended at most once per day of activity. Server Actions additionally carry Next.js's built-in origin check.
- **Session validation.** Because cookie caching is not enabled, every call to `auth.api.getSession` validates the token against the database, so revoking a session takes effect on the next request.
- **Rate limiting.** Better Auth's rate limiter is enabled in production, allowing 100 requests per 60-second window per client on authentication endpoints, which slows down credential-stuffing and brute-force attempts.
- **Open-redirect protection.** The `next` parameter used after sign-in is only honoured if it is a same-site relative path (it must start with `/` and not `//`).

### 2.5.2 Authorisation (role-based access control)

Agatesedge has three roles stored in `user.role`: `customer` (default), `vendor` and `admin`. Authorisation is enforced at three levels:

1. **Optimistic check in the proxy.** `src/proxy.ts` runs before rendering for `/vendor/*`, `/admin/*`, `/account/*`, `/checkout/*` and `/cart`. It only checks that a session cookie *exists* and otherwise redirects to `/sign-in?next=...`. This avoids rendering protected pages for anonymous visitors, but it is deliberately not trusted for security because a cookie's presence does not prove it is valid.
2. **Authoritative server-side checks.** Every protected page and every Server Action calls a helper from `src/lib/rbac.ts`:
   - `getCurrentUser()` validates the session and returns `null` for anonymous **or banned** users (memoised per request with React `cache`).
   - `requireUser()` redirects anonymous users to sign-in.
   - `requireRole(roles)` / `requireAdmin()` redirect users without the required role to `/forbidden`.
   - `requireVendor()` additionally requires the vendor's store to be `APPROVED`; applicants and suspended vendors are redirected to `/sell`, where their status is shown.
3. **Ownership checks in services.** A valid role is not enough to act on a specific record. Services scope every query to the caller:
   - Vendor order operations load the shipment through `loadForActor`, which throws `ForbiddenError` unless `vendorOrder.vendorId` matches the acting vendor (or, for customers, the order belongs to them).
   - Product operations use `getOwnedProduct(vendorId, productId)`.
   - Customer data (cart items, addresses, orders, notifications) is always queried with `where: { userId }`, so identifiers belonging to other users simply are not found.
   - Review replies check that the reviewed product belongs to the replying vendor.

The CSV export Route Handler (`/api/export/[resource]`) applies the same rules: anonymous requests receive HTTP 401; vendor resources are only served to users with the `vendor` role and an `APPROVED` store and are always queried with that vendor's id (a vendor cannot export another store's data by changing the URL); admin resources require the `admin` role (HTTP 403 otherwise). Responses are sent with `Cache-Control: no-store`.

Additional rules prevent privilege abuse: administrators cannot ban or change the role of themselves, administrators cannot be banned, administrators cannot open a store, and the `vendor` role can only be assigned to a user whose store is already approved. Moderation decisions are also state-checked: a product can only be approved from `PENDING_REVIEW` or `REJECTED`, and only rejected from `PENDING_REVIEW` (rejection) or `ACTIVE` (take-down), so a stale or replayed request cannot publish a draft or archived product.

### 2.5.3 Input validation and output encoding

- Every Server Action parses its input with a Zod schema (`src/lib/validators/*`) before any business logic runs. Schemas trim text (email addresses are trimmed and lower-cased *before* validation), enforce lengths, validate email addresses, Nigerian phone numbers (`^(\+?234|0)[789][01]\d{8}$`), the list of Nigerian states, 10-digit NUBAN account numbers and numeric ranges, and convert naira inputs to integer kobo.
- Category specification values are filtered against the category template (`specsFromForm`): unknown keys are dropped, `select` values must be one of the allowed options, `number` values must be numeric and all values are truncated to 200 characters.
- Database access uses Prisma's parameterised queries; the few raw SQL statements use tagged-template parameters (`` $queryRaw`... ${value}` ``), never string concatenation, which prevents SQL injection.
- React escapes all rendered text by default. Email templates escape user-supplied text with `escapeHtml`.
- Uploaded files are checked for MIME type (JPEG, PNG, WebP, GIF) and size (4 MB), and stored under random UUID names so that user-supplied file names never reach the file system. Server Action request bodies are limited to 26 MB.
- Table URLs are untrusted input too: `parseTableQuery` (`src/lib/table.ts`) accepts a `sort` value only if it is a key of the table's whitelist (`src/server/queries/vendor-tables.ts`, `admin-tables.ts`), each mapping to a fixed Prisma `orderBy`; page sizes are limited to 10, 20, 50 or 100 and search text to 100 characters.
- CSV exports are protected against **spreadsheet formula injection** (CSV injection): `toCsv` prefixes any text cell that starts with `=`, `+`, `-`, `@`, a tab or a carriage return with an apostrophe, so spreadsheet software shows it as text instead of executing it.

### 2.5.4 Payment integrity

Payment handling assumes that both the browser and the network are untrusted:

| Threat | Control | Location |
|---|---|---|
| Forged redirect (customer edits `status=successful` in the callback URL) | The callback's query parameters are never trusted; `confirmPayment` calls `GET /v3/transactions/{id}/verify` and uses only the verified response. | `payment.service.ts`, callback route |
| Forged webhook | The `verif-hash` header must equal `FLW_SECRET_HASH`, compared with `crypto.timingSafeEqual` to avoid timing attacks; invalid requests receive HTTP 401. Even an authentic webhook's body is not trusted and is re-verified with the API. | `flutterwave.ts` (`isValidWebhookSignature`), webhook route |
| Transaction substitution (paying a small, different transaction and presenting its id) | The verified `tx_ref` must equal the stored payment's `txRef`. | `confirmPayment` |
| Under-payment or wrong currency | Verified currency must equal the stored currency (`NGN`) and verified amount must be at least the stored `amountKobo`; otherwise the payment is marked failed and administrators are notified. | `confirmPayment` |
| Duplicate processing (redirect and webhook arrive together, webhook retries) | An idempotency guard: a conditional update `UPDATE payment SET status='SUCCESSFUL' WHERE id=? AND status <> 'SUCCESSFUL'` inside the fulfilment transaction. Only the caller whose update affects one row performs fulfilment; every other caller returns `already_paid`. | `fulfilPaidOrder` |
| Paying twice for one order (two payment attempts both succeed) | If the order is already `PAID` or `COMPLETED`, the second payment is recorded and administrators are notified to refund it. | `fulfilPaidOrder` |
| Payment arriving after cancellation | Shipments that are no longer awaiting payment are flagged `refundRequired` instead of being fulfilled. | `fulfilPaidOrder` |
| Simulator left reachable (a payment created in simulation mode confirmed with a forged `sim_ok_` transaction id after switching to real payments) | `gatewayFor("simulated")` throws unless `PAYMENTS_SIMULATED=true`, so simulated payments can only be confirmed while the simulator is deliberately enabled. | `payment.service.ts` |
| Card data exposure | Card details are entered only on Flutterwave's hosted page; Agatesedge never receives or stores them. | Architecture |
| Secret leakage | The Flutterwave secret key is only used server-side (`flwRequest`), never sent to the browser. | `flutterwave.ts` |

Outbound calls to Flutterwave use a 20-second timeout and `cache: "no-store"`.

### 2.5.5 Concurrency control

| Risk | Control |
|---|---|
| **Overselling** the last units when two customers pay at the same time | Stock is decremented at payment confirmation with a *conditional* update `UPDATE product SET stockQty = stockQty - q WHERE id = ? AND stockQty >= q`. PostgreSQL evaluates the condition atomically under a row lock, so at most one of two concurrent updates can succeed for the last unit. If any item of a shipment fails, the items already taken are restored and the shipment is cancelled and flagged for refund (`reserveStock`). |
| **Overdrawing a vendor wallet** with two simultaneous payout requests | `requestPayout` begins with `SELECT id FROM vendor_profile WHERE id = ? FOR UPDATE`, which serialises payout requests per vendor. The balance is computed and the `PAYOUT_DEBIT` written inside the same transaction, so the second request sees the reduced balance. |
| **Double payment of a payout** by two administrators | `approvePayout` first claims the payout with `UPDATE payout SET status='PROCESSING' WHERE id=? AND status='REQUESTED'`; only one claim can succeed. `finalisePayout` and `rejectPayout` use the same conditional pattern, which also makes repeated transfer webhooks harmless. |
| **Customer cancels an unpaid order while its payment is being confirmed** | `cancelUnpaidOrder` cancels each shipment with `UPDATE vendor_order SET status='CANCELLED' WHERE id=? AND status IN ('AWAITING_PAYMENT','CANCELLED')`. If the payment confirmation has already moved a shipment to `PROCESSING`, the update affects no rows and the cancellation is refused ("This order has just been paid and can no longer be cancelled here"), so a paid order is never cancelled without a refund. This race was found by integration test IT-14 and fixed. |
| **Conflicting shipment updates** (vendor ships while administrator cancels) | Each transition is validated by the state machine (`assertTransition`) and applied with `UPDATE vendor_order ... WHERE id=? AND status=<status read>` (optimistic concurrency). If another actor changed the status first, the update affects no rows and the user is asked to refresh. |

### 2.5.6 Monetary precision

All money is stored as **integer kobo** (`priceKobo`, `totalKobo`, `amountKobo`, and so on; 1 NGN = 100 kobo) and all rates as **integer basis points** (`commissionBps`; 1 % = 100 bps). Floating-point numbers cannot represent most decimal fractions exactly (0.1 + 0.2 ≠ 0.3), and repeated rounding errors would make ledgers fail to reconcile. With integers, sums are exact. The only division, applying a commission rate, is performed once per vendor shipment by `applyBps` (`src/lib/money.ts`), which rounds half away from zero and rejects non-integer inputs. Conversion between naira and kobo happens only at the system boundaries: Zod schemas convert user input, the gateway adapter converts to naira for Flutterwave's API, and `formatNaira` formats values for display.

Because the money columns are 32-bit `INTEGER` (maximum 2,147,483,647 kobo, about ₦21.47 million), any single amount is limited to `MAX_AMOUNT_KOBO` = 2,000,000,000 kobo (₦20,000,000). The limit is enforced at three points: the shared Zod naira validator (`nairaAmount` in `src/lib/validators/common.ts`) for every price, setting and payout typed into a form; `placeOrder`, which refuses an order whose total exceeds it; and `requestPayout`. Sums over many rows (GMV, revenue charts, balances) are computed with `SUM(...)::bigint` in SQL or by PostgreSQL's 64-bit aggregation and are not affected. Migrating the columns to `BIGINT` would remove the limit.

### 2.5.7 Audit logging

Every administrative state change writes an `audit_log` row within the same transaction as the change, recording the actor, an action name (`vendor.approve`, `vendor.reject`, `vendor.suspend`, `vendor.commission`, `product.approve`, `product.reject`, `product.feature`, `product.unfeature`, `category.create`, `category.update`, `category.delete`, `brand.create`, `brand.update`, `brand.delete`, `review.hide`, `review.unhide`, `user.ban`, `user.unban`, `user.role`, `payout.approve`, `payout.paid`, `payout.failed`, `payout.reject`, `order.refund`, `settings.update`), the entity type and identifier, and metadata such as the reason or the before/after values of settings. Because the audit row commits or rolls back with the change, the log cannot claim an action that did not happen.

### 2.5.8 Banned users and session revocation

Banning a user (`setUserBanned`) sets `user.banned` and, in the same transaction, **deletes all of the user's sessions**, so the user is signed out everywhere immediately. Subsequent sign-in attempts are rejected by the Better Auth admin plugin, and `getCurrentUser()` treats any remaining banned session as anonymous. If the banned user owns an `APPROVED` store, the same transaction **suspends the store** (recording "Owner account banned: <reason>" as the status reason), so its products disappear from the storefront and it cannot request payouts. Unbanning restores the account only; an administrator reinstates the store explicitly after review.

### 2.5.9 Error handling and information disclosure

Services throw `AppError` (and its subclasses `NotFoundError` and `ForbiddenError`) for expected business-rule violations; these carry safe, user-facing messages. `runAction` converts them to `{ ok: false, error }`. Any other exception is logged on the server and the user sees only "Something went wrong. Please try again.", which prevents stack traces or SQL details from leaking.

---

## 2.6 Cross-Cutting Services

| Concern | Design |
|---|---|
| Notifications | `notify(client, input)` inserts in-app notifications using the *same* transaction client as the business operation, so a notification exists only if the operation committed. `notifyAdmins` fans a notification out to all administrators. |
| Email | `emailUser` renders a branded HTML template and sends it with Nodemailer *after* the transaction commits, without awaiting the result (fire-and-forget). `sendEmail` catches and logs all errors, so an unavailable mail server can never roll back an order. If `SMTP_HOST` is not set, emails are skipped. |
| Configuration | Runtime settings are read lazily from environment variables (`src/lib/env.ts`), so tests can override them. Business settings that administrators can change at runtime live in the `platform_setting` table (a single row with id `default`, created on first read). |
| Gateway abstraction | `PaymentGateway` is an interface with two implementations, `flutterwaveGateway` and `simulatedGateway`. `getGateway()` selects one based on `PAYMENTS_SIMULATED`; payment re-verification uses the provider recorded on the payment row. This is an application of the Strategy and Adapter patterns and is what makes the payment flows testable offline. |

---

## 2.7 User Interface Design

### 2.7.1 Themes

Agatesedge supports **light, dark and system** colour themes. `ThemeProvider` (`src/components/shared/theme.tsx`, built on `next-themes`) toggles a `dark` class on the `<html>` element; it defaults to the light theme (users may pick Dark, or System to follow the operating system) and stores the choice in the browser's `localStorage`. All colours are CSS custom properties defined twice in `src/app/globals.css` (under `:root` for light and `.dark` for dark), so components never hard-code colours; status badges have explicit `dark:` variants to stay legible. The `ThemeToggle` menu ("Change theme": Light, Dark, System) appears in the storefront header, the Vendor Center and administration top bars and the authentication pages. Its icons switch purely in CSS, so the server-rendered page never flashes the wrong icon, and theme changes cross-fade.

### 2.7.2 Typography

Two typefaces from one family are loaded with `next/font` in `src/app/layout.tsx`, which self-hosts them at build time and exposes them as CSS variables. **IBM Plex Sans** (`--font-sans`) is used for all interface text, headings included; it has an engineering character that suits an electrical company and clear tabular numerals for prices and tables. **IBM Plex Mono** (`--font-code`) is used for order numbers, payment and payout references and other codes. Headings use weight 600 rather than heavier display weights, and corners use a small 6 px base radius.

### 2.7.3 Motion

Motion is used sparingly to show structure and continuity:

- Route changes cross-fade briefly (0.22 s view transition).
- `animate-pop` (0.18 s, no overshoot) for the cart count when it changes, and `.skeleton-shimmer` for loading placeholders shown by Suspense fallbacks.
- Hover states change colour or underline only; cards do not lift, scale or cast large shadows, and lists and tables appear at once rather than animating in.
- A **view transition** morphs a product's image from its card in a grid to the gallery on the product page, using React's `<ViewTransition>` (`product-card.tsx`, `product-gallery.tsx`).
- Theme changes cross-fade.

All of this is disabled under `@media (prefers-reduced-motion: reduce)`, which turns off animations, transitions and view-transition effects for users who ask their operating system to reduce motion.

### 2.7.4 Data tables

Vendor and administration tables are **URL-driven and server-rendered**. The query string holds the whole table state, for example `/admin/orders?status=PAID&sort=total&dir=desc&q=VM-2611&page=2&pageSize=50`:

1. The page passes its `searchParams` to `parseTableQuery`, which validates them against the table's sort whitelist and returns `page`, `pageSize`, `q` and a Prisma `orderBy`.
2. The service list function (for example `listAllOrders`) applies the filters, search, ordering and paging in one database query plus a count.
3. The table renders `SortHead` headers (`data-table.tsx`), which link to the next sort state (ascending → descending → default) and expose `aria-sort` to assistive technology; numbered pagination links are built with `tableHref`.
4. `TableToolbar` (`table-toolbar.tsx`) is the only client component: its search box updates `?q=` 300 ms after typing stops, `FilterSelect` dropdowns update their parameter, the rows-per-page selector updates `pageSize`, and **Export CSV** links to `/api/export/<resource>` with the same query string.

Because the state is in the URL, every view can be bookmarked, shared and reloaded, works with the browser's back button, and is rendered on the server without client-side data fetching. The export Route Handler reuses the same whitelist and service functions with a page size of 5,000 rows, so the file always matches what is on screen. It returns UTF-8 with a byte-order mark so that spreadsheet software displays the naira sign and names correctly.

| Area | Tables with search, sort and pagination | Additional filters |
|---|---|---|
| Vendor Center | Products, inventory, orders, earnings, payouts and reviews (CSV export for products, orders, earnings and payouts) | Earnings: entry type; payouts: status; reviews: rating; orders and products: status; inventory: low stock only |
| Administration | Vendors, products, orders, payouts, users, reviews, audit log (all with CSV export) | Orders: status and refunds required; users: role; reviews: rating and visibility; audit log: action |

---

## 2.8 Services Module

The services module lets approved vendors (individual engineers, technicians or firms) list installation, repair and maintenance work, and lets customers request a specific provider. It reuses the existing building blocks rather than adding a separate provider type:

- **Providers are vendors.** A service belongs to a `VendorProfile`, so onboarding, administrator approval, suspension and the Vendor Center apply unchanged. Two optional profile fields, `yearsExperience` and `qualifications`, are edited in Store settings and shown on service pages and store pages.
- **Categories in code.** The eight service categories (`src/lib/service-categories.ts`) carry a name, icon, description and photo (`public/images/services/<slug>.webp`, credited on `/credits`). Services store the category slug, validated by Zod.
- **Request state machine.** `src/server/domain/service-request.ts` holds one table of rules: which action (`quote`, `decline`, `accept`, `complete`, `cancel`) each party (`customer`, `provider`) may take from which status, and the resulting status. `nextServiceStatus` throws a user-facing error for any other step. The service layer (`service-request.service.ts`) loads the request with an ownership check (`loadForActor`), asks the domain for the next status and applies it with `updateMany({ where: { id, status: <current> } })`; if another change landed first, no row matches and the action is refused. The same optimistic pattern is used for shipments (§2.5.5).
- **Conversation.** Each request has a message thread (`ServiceMessage`). Sending a quote also posts a message, so the thread is a complete record of what was agreed. Every step and every message notifies the other party in-app (inside the transaction) and by email (after commit), through the existing notification service.
- **Contact details.** The provider sees the customer's address and phone number from the start, because the customer sends them in the request. The customer sees the provider's phone number and email only after accepting a quote, which keeps first contact on the platform.
- **No payment or ledger.** The quote amount is recorded but the platform does not take payment for services, charge commission on them or write ledger entries. The customer pays the provider directly when the job is done.
- **Public visibility.** As for products, only `ACTIVE` services of `APPROVED` vendors are shown (`publicServiceWhere`). A provider can pause a service; an administrator can suspend it with a reason (audited), and a suspended service cannot be resumed by the provider. Service pages are rendered dynamically (no `"use cache"`), so pausing or suspending takes effect immediately.

