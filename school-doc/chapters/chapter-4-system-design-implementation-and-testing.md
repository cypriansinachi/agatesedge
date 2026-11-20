# CHAPTER FOUR: SYSTEM DESIGN, IMPLEMENTATION AND TESTING

<!-- Detailed versions of every section: docs/02-architecture.md, docs/03-database.md, docs/04-uml.md,
     docs/05-testing.md and docs/07-deployment.md. Figures come from docs/diagrams/png/ and docs/screenshots/. -->

## 4.1 System Architecture

### 4.1.1 Architectural style

Agatesedge uses a **layered architecture** built as a single deployable application (a "modular monolith"). The user interface, the request handlers, the business logic and the data access code live in one application, organised into strict layers in which each layer uses only the layers below it (Fowler, 2002; Sommerville, 2016).

This style was chosen for four reasons:

1. **Appropriate complexity.** One developer, one database and closely related business processes. A single payment changes stock, order status, the vendor ledger and notifications together, and a single application can do all of this in one database transaction.
2. **Separation of concerns.** Business rules are kept out of the user interface. The same service function, for example "mark a shipment delivered", is reused by the customer, vendor and administrator screens.
3. **Testability.** Pure business rules (pricing, order states, ledger arithmetic) can be tested without a database, and services can be tested against a real test database with the payment gateway replaced by a simulator.
4. **Clarity.** Each layer corresponds to a folder in the source code, so the design can be traced from the diagram to the code.

![Figure 4.1: Layered architecture](../../docs/diagrams/png/architecture-layers.png)

*Figure 4.1: Layered architecture of the Agatesedge system*

### 4.1.2 Layers and responsibilities

**Table 4.1: Layers of the system**

| Layer | Location in source code | Responsibility |
|---|---|---|
| Presentation | `src/app`, `src/components` | Renders pages on the server and handles interactivity in the browser (forms, charts, menus). Contains no business rules. |
| Controllers | `src/server/actions`, `src/app/api` | Check who the user is and what they may do, validate input, call one service function, and return a result or HTTP response. |
| Services | `src/server/services` | Carry out each use case (checkout, payment confirmation, fulfilment, payouts, onboarding, moderation, analytics), own the database transactions and check ownership of records. |
| Domain | `src/server/domain` | Pure business rules with no database access: order splitting and commission, the shipment state machine, wallet arithmetic and specification templates. |
| Data access | `src/lib/db.ts` | A single Prisma database client, shared by all services. |
| Integrations | `src/lib/flutterwave.ts`, `email.ts`, `storage.ts`, `auth.ts` | Wrap external services (payment gateway, email, image storage, authentication) behind small interfaces. |
| Database | PostgreSQL 16 | Persistent data, constraints, indexes and row locks. |

### 4.1.3 Security design

Security is applied at every layer (OWASP Foundation, 2021):

- **Authentication:** email and password, with passwords stored as salted scrypt hashes and sessions held in signed, `httpOnly` cookies that JavaScript cannot read.
- **Role-based access control:** three roles (customer, vendor, administrator). Every protected page and every action checks the role on the server. A vendor's store must also be approved before the vendor can use the Vendor Center.
- **Ownership checks:** services only load records that belong to the user, so a vendor cannot act on another vendor's order by changing an identifier in the request.
- **Input validation:** every form is validated on the server with Zod schemas, including Nigerian phone numbers, states and 10-digit bank account numbers.
- **Payment integrity:** the system never trusts the payment status reported by the browser or by a webhook. It verifies every transaction with Flutterwave, checks that the reference, currency and amount match the order, and authenticates webhooks with a shared secret compared in constant time.
- **Card data:** customers enter card details only on Flutterwave's hosted page, so the system never receives or stores card data.
- **Audit log:** every administrative action is recorded with the actor, the action and the affected record.

## 4.2 Database Design

### 4.2.1 Entity-relationship model

The database was designed using the entity-relationship approach (Chen, 1976) and implemented in PostgreSQL 16. It contains **24 tables** grouped into seven areas. Figure 4.2 shows the main entities and their relationships; the full diagram with all attributes is in `docs/diagrams/png/erd-full.png`.

![Figure 4.2: Entity-relationship overview](../../docs/diagrams/png/erd-overview.png)

*Figure 4.2: Entity-relationship diagram (overview)*

### 4.2.2 Description of tables

**Table 4.2: Database tables**

| Area | Table | Purpose |
|---|---|---|
| Authentication | `user` | Registered users, with role (customer, vendor, admin) and ban status |
| | `session` | Active sign-in sessions |
| | `account` | Sign-in credentials (password hash) |
| | `verification` | Verification tokens (reserved for email verification) |
| Vendors | `vendor_profile` | A user's store: name, contact details, CAC number, verified bank account, status (pending, approved, rejected, suspended) and optional commission rate |
| Catalogue | `category` | Two-level category tree with a specification template for each category |
| | `brand` | Product brands |
| | `product` | Product listings: vendor, category, brand, price, stock, condition, warranty, specifications, status, rating and units sold |
| | `product_image` | Up to six images per product |
| Customer shopping | `address` | Customers' delivery addresses |
| | `cart`, `cart_item` | Each customer's shopping cart and its items |
| | `wishlist_item` | Saved products |
| | `review` | Ratings and comments on purchased items, with vendor replies |
| Orders | `order` | A customer's checkout: totals, status and a copy of the delivery address |
| | `vendor_order` | One shipment per vendor within an order: status, commission rate, vendor net amount, courier and tracking number |
| | `order_item` | Items in a shipment, with the product name and price at the time of purchase |
| | `order_event` | Time-stamped status history of each shipment |
| Payments and settlement | `payment` | Each payment attempt with its unique reference, amount and verified result |
| | `ledger_entry` | Append-only record of each vendor's sale credits, commission, reversals and payout debits |
| | `payout` | Vendors' withdrawal requests, with a copy of the bank details and the outcome |
| Platform | `platform_setting` | Commission, hold period, shipping fee, free-shipping threshold, minimum payout |
| | `notification` | In-app notifications |
| | `audit_log` | Record of administrative actions |

### 4.2.3 Key relationships

| Relationship | Cardinality | Meaning |
|---|---|---|
| User – Vendor profile | 1 : 0..1 | A user may own at most one store. |
| Order – Vendor order | 1 : 1..* | A checkout is split into one shipment per vendor. |
| Vendor order – Order item | 1 : 1..* | Each shipment contains that vendor's items. |
| Order item – Review | 1 : 0..1 | Each purchased item can be reviewed at most once. |
| Category – Category | 0..1 : * | Categories form a tree (limited to two levels). |
| Order – Payment | 1 : 0..* | Each payment attempt, including retries, is a separate record. |
| Vendor profile – Ledger entry | 1 : * | A vendor's wallet is the set of its ledger entries. |

### 4.2.4 Normalisation

The schema is in **Third Normal Form (3NF)** (Elmasri & Navathe, 2016). Facts about vendors, categories, brands and users are stored once and referenced by foreign keys, and vendor balances are never stored; they are always calculated from ledger entries. A few values are copied on purpose to preserve history. For example, an order item keeps the product name and price at the time of purchase, so an invoice stays correct even if the vendor later changes the product. Likewise, each shipment keeps the commission rate in force at the time of sale.

All money is stored as **whole kobo** in integer columns and all rates as **basis points** (1% = 100 basis points). This avoids the rounding errors of floating-point numbers, so that ledgers always add up exactly.

### 4.2.5 Vendor wallet ledger

Each vendor's wallet is an **append-only ledger**. Entries are never edited or deleted; every correction is a new entry. Table 4.3 shows how the ledger of a vendor changes during one sale, with 10% commission and a 3-day hold period.

**Table 4.3: Worked example of a vendor ledger (one ₦250,000 sale)**

| Step | Event | Ledger entry | Amount (₦) | Available (₦) | On hold (₦) |
|---|---|---|---|---|---|
| 1 | Payment confirmed | Sale credit (price + shipping) | +252,500 | 0 | 252,500 |
| | | Commission (10% of ₦250,000) | −25,000 | 0 | 227,500 |
| 2 | Shipment delivered (day 2) | Hold period starts (until day 5) | — | 0 | 227,500 |
| 3 | Day 5 reached | — | — | 227,500 | 0 |
| 4 | Vendor requests a ₦200,000 payout | Payout debit (funds reserved) | −200,000 | 27,500 | 0 |
| 5a | Administrator pays it | — | — | 27,500 | 0 |
| 5b | *or* administrator rejects it | Payout reversal | +200,000 | 227,500 | 0 |

## 4.3 UML Diagrams

The system was modelled with the Unified Modeling Language (Booch et al., 2005). The use case diagrams are in Section 3.7. This section presents the main sequence, activity, state and class diagrams; all 28 diagrams are in `docs/diagrams/png/`.

### 4.3.1 Sequence diagram: checkout and payment

Figure 4.3 shows how a multi-vendor checkout is paid and confirmed. The payment is confirmed exactly once, even if both the browser redirect and the Flutterwave webhook arrive, and even if they arrive at the same moment.

![Figure 4.3: Checkout and payment sequence diagram](../../docs/diagrams/png/seq-checkout-payment.png)

*Figure 4.3: Sequence diagram of multi-vendor checkout and payment confirmation*

### 4.3.2 Sequence diagram: vendor onboarding

Figure 4.4 shows a vendor application. The vendor's bank account name is verified through Flutterwave before the application is saved, and an administrator then approves or rejects it.

![Figure 4.4: Vendor onboarding sequence diagram](../../docs/diagrams/png/seq-vendor-onboarding.png)

*Figure 4.4: Sequence diagram of vendor onboarding and approval*

### 4.3.3 Activity diagram: order lifecycle

![Figure 4.5: Checkout and payment activity diagram](../../docs/diagrams/png/activity-checkout-payment.png)

*Figure 4.5: Activity diagram of checkout and payment*

### 4.3.4 State diagram: shipment

Each shipment moves through a fixed set of states. The rules are enforced in one place in the code (`src/server/domain/order-state.ts`), so an invalid change, such as cancelling a shipment that has already been shipped, is always refused.

![Figure 4.6: Shipment state diagram](../../docs/diagrams/png/state-vendor-order.png)

*Figure 4.6: State machine diagram of a shipment (vendor order)*

### 4.3.5 Class diagram

![Figure 4.7: Class diagram of the core services](../../docs/diagrams/png/class-core.png)

*Figure 4.7: Class diagram of the checkout, payment, fulfilment and settlement services*

### 4.3.6 Design patterns

| Pattern | Where it is used | Purpose |
|---|---|---|
| Layered architecture and service layer | Whole application | Separate presentation, control, business logic and data access (Fowler, 2002) |
| Strategy and adapter | Payment gateway interface with Flutterwave and simulator implementations | Swap the payment provider without changing business logic; test offline (Gamma et al., 1994) |
| State machine | Shipment status transitions | Central, testable rules for status changes |
| Unit of work | Database transactions | Several changes commit or roll back together |
| Optimistic concurrency | Conditional updates ("update only if the status is still X") | Prevent double processing without long locks |
| Pessimistic locking | `SELECT … FOR UPDATE` in payout requests | Prevent two payouts overdrawing one wallet |
| Snapshot | Order items, delivery address, payout bank details | Preserve historical facts |
| Append-only ledger | `ledger_entry` | Auditable wallet with no stored balance |

## 4.4 Interface Design

The interface was designed to be simple, familiar and usable on phones, following established usability principles (Nielsen, 1993). The design uses one typeface family (IBM Plex Sans), consistent colours defined as theme tokens, light and dark themes, clear status labels, loading placeholders and confirmation messages after every action. All screens adapt from 390-pixel phone screens to desktops. The following screens show the main parts of the system. The stores and products shown are demonstration data.

![Figure 4.8: Home page](../../docs/screenshots/home.png)

*Figure 4.8: Storefront home page*

![Figure 4.9: Product page](../../docs/screenshots/product-detail.png)

*Figure 4.9: Product page with price, stock, vendor and specifications*

![Figure 4.10: Cart](../../docs/screenshots/cart.png)

*Figure 4.10: Cart with items from several vendors*

![Figure 4.11: Checkout](../../docs/screenshots/checkout.png)

*Figure 4.11: Checkout showing one shipment per vendor*

![Figure 4.12: Order tracking](../../docs/screenshots/order-detail-tracking.png)

*Figure 4.12: Customer order page with shipment tracking*

![Figure 4.13: Vendor application](../../docs/screenshots/sell-apply.png)

*Figure 4.13: Vendor application form with bank-account verification*

![Figure 4.14: Vendor dashboard](../../docs/screenshots/vendor-dashboard.png)

*Figure 4.14: Vendor Center dashboard*

![Figure 4.15: Product form](../../docs/screenshots/vendor-product-form.png)

*Figure 4.15: Vendor product form with category-specific specifications*

![Figure 4.16: Vendor orders](../../docs/screenshots/vendor-orders.png)

*Figure 4.16: Vendor order queue*

![Figure 4.17: Admin dashboard](../../docs/screenshots/admin-dashboard.png)

*Figure 4.17: Administration dashboard*

![Figure 4.18: Admin vendors](../../docs/screenshots/admin-vendors.png)

*Figure 4.18: Administration: vendor applications and stores*

![Figure 4.19: Admin payouts](../../docs/screenshots/admin-payouts.png)

*Figure 4.19: Administration: payout processing*

## 4.5 Implementation

### 4.5.1 Development environment

**Table 4.4: Development environment**

| Item | Specification |
|---|---|
| Computer | **[CONFIRM: make/model, processor, RAM]** |
| Operating system | macOS |
| Runtime and package manager | Node.js 22 LTS, pnpm 9 |
| Database | PostgreSQL 16 in Docker (Docker Compose) |
| Email testing | Mailpit (captures all emails locally) |
| Code editor | Visual Studio Code |
| Version control | Git, hosted on GitHub |
| Browsers | Google Chrome, Mozilla Firefox, mobile browser emulation |

### 4.5.2 Source code structure

```
src/
  app/
    (storefront)/     Public shop, cart, checkout and customer account pages
    (auth)/           Sign-in and sign-up
    vendor/           Vendor Center
    admin/            Administration console
    api/              Sign-in, payment callback, webhook, CSV export, health check
  components/         User-interface components
  lib/                Authentication, access control, database, money,
                      Flutterwave, email, storage, validation schemas
  server/
    actions/          Controllers (Server Actions)
    services/         Business logic
    domain/           Pure business rules
    queries/          Cached data for public pages
prisma/               Database schema, migrations and seed data
tests/                Unit, integration and end-to-end tests
```

### 4.5.3 Key implementation details

**Exact money arithmetic.** Commission is the only division in the money calculations. It is done once per shipment by a single function, which rejects non-integer input and rounds half away from zero:

```ts
export function applyBps(amountKobo: number, bps: number): number {
  if (!Number.isInteger(amountKobo)) throw new Error("amountKobo must be an integer");
  if (!Number.isInteger(bps) || bps < 0 || bps > BPS_DENOMINATOR) {
    throw new Error("bps must be an integer between 0 and 10000");
  }
  const raw = (amountKobo * bps) / BPS_DENOMINATOR;
  return Math.sign(raw) * Math.round(Math.abs(raw));
}
```

**Payment confirmed exactly once.** The browser redirect and the Flutterwave webhook can both arrive for the same payment, sometimes at the same moment. Inside the payment transaction, the system marks the payment successful *only if it is not already successful*. Only the request whose update succeeds goes on to reserve stock and credit vendors; every other request returns "already paid":

```ts
const claimed = await tx.payment.updateMany({
  where: { id: paymentId, status: { not: "SUCCESSFUL" } },
  data: { status: "SUCCESSFUL", providerTxId: verified.id, verifiedAt: new Date(),
          rawResponse: verified.raw as object },
});
if (claimed.count === 0) return { kind: "already_paid", orderId: payment.orderId };
```

**No overselling.** Stock is reduced with a conditional update that succeeds only if enough stock remains. If two customers pay for the last unit at the same time, the database lets only one update succeed, and the other shipment is cancelled and flagged for refund:

```ts
const res = await tx.product.updateMany({
  where: { id: item.productId, stockQty: { gte: item.quantity } },
  data: {
    stockQty: { decrement: item.quantity },
    soldCount: { increment: item.quantity },
  },
});
if (res.count === 0) { await restock(tx, taken); return false; }
```

**No overdrawn wallets.** A payout request first locks the vendor's row, so that two simultaneous requests are processed one after the other and the second one sees the reduced balance:

```ts
await tx.$queryRaw`SELECT id FROM vendor_profile WHERE id = ${vendorId} FOR UPDATE`;
```

**Payment simulator.** The payment gateway is an interface with two implementations: the real Flutterwave gateway and a simulator. The simulator lets the whole purchase, fulfilment and payout process be demonstrated and tested without a network connection. It is locked out automatically when real payments are switched on, so it cannot be used to fake a payment in production.

## 4.6 Testing

### 4.6.1 Test strategy

Testing followed the **test pyramid** (Cohn, 2009): many fast tests of pure business rules, fewer tests of services against a real database, and a small number of end-to-end tests that drive a real browser through complete user journeys.

**Table 4.5: Test levels**

| Level | Tool | What is tested |
|---|---|---|
| Unit | Vitest (8 files) | Money conversion and rounding; order splitting, shipping and commission; shipment state machine; wallet balances and payout validation; specification templates; webhook signature checks; input validation |
| Integration | Vitest against a dedicated PostgreSQL test database (8 files) | Checkout and payment confirmation; duplicate and concurrent confirmations; tampered amounts; overselling; webhook and callback handlers; fulfilment and cancellations; payouts and their concurrency; reviews; vendor onboarding |
| End-to-end | Playwright in Chromium (5 files) | Access control for each role; vendor, product and payout approval; multi-vendor purchase; payment retry; shipping and delivery; product creation with image upload; tables, CSV export and themes |
| Fresh install | Playwright against an empty database and a production build | The full launch journey, from the first administrator to a paid vendor payout |
| Static checks | ESLint, TypeScript, production build | Code quality, type safety, and that every page builds |

Integration tests use a real PostgreSQL database instead of mocks, because the most important properties of the system (no overselling, payment applied once, no overdrawn wallets) depend on the database's transactions and locks.

### 4.6.2 Test results

**Table 4.6: Summary of automated test results (20 November 2026)**

| Suite | Tests | Passed | Failed |
|---|---|---|---|
| Unit tests | 110 | 110 | 0 |
| Integration tests | 80 | 80 | 0 |
| End-to-end tests (development server) | 17 | 17 | 0 |
| End-to-end tests (production build) | 17 | 17 | 0 |
| Fresh-install launch journey | 9 | 9 | 0 |
| Site-wide check (5 user roles, desktop and phone widths, production build) | 247 pages | 247 | 0 |
| Lint, type check and production build | — | Clean | — |

### 4.6.3 Selected test cases

**Table 4.7: Selected test cases and results**

| ID | Requirement | Test case | Expected result | Result |
|---|---|---|---|---|
| E2E-01 – E2E-03 | FR-46 | Open the admin console and Vendor Center as a guest, a customer and a vendor | Guests sent to sign-in; customers and vendors see "Access denied" | Pass |
| E2E-05 | FR-30 | Administrator approves a pending vendor application | Vendor can open the Vendor Center | Pass |
| E2E-10 | FR-10, FR-11, FR-40 | Customer buys from two vendors and pays | One order with two shipments, both "Payment confirmed"; cart emptied | Pass |
| E2E-11 | FR-11 | Customer's payment fails, then is retried | Retry succeeds and the order is paid | Pass |
| E2E-12 | FR-24 | Vendor ships an order with courier and tracking number, then marks it delivered | Status changes recorded and shown to the customer | Pass |
| E2E-13 | FR-20, FR-21 | Vendor lists a product with specifications and an uploaded image | Product saved and submitted for review | Pass |
| IT-04 | FR-40, NFR-11 | Five identical payment confirmations arrive at the same time | Order fulfilled exactly once | Pass |
| IT-10 | FR-40, NFR-05 | Flutterwave reports less than the order total, or another currency | Payment marked failed; order not paid | Pass |
| IT-15 | FR-41, NFR-11 | Two customers pay for the last unit at the same time | One shipment proceeds; the other is cancelled and flagged for refund; stock never negative | Pass |
| IT-16 | NFR-05 | Webhook sent with a wrong or missing signature | Rejected with HTTP 401; nothing changed | Pass |
| IT-23 | FR-24 | Vendor cancels a paid shipment before shipping | Stock restored, earnings reversed, refund flagged | Pass |
| IT-26 | FR-26, NFR-11 | Two simultaneous payout requests for the full balance | Exactly one succeeds | Pass |
| IT-29 | FR-14 | Customer tries to review an item before delivery, then twice after delivery | First refused; second accepted; third refused | Pass |

The complete set of 74 manual acceptance test cases (TC-01 to TC-74), with a mapping from every functional requirement to its tests, is in `docs/05-testing.md` (Appendix E). **[CONFIRM: if you run the acceptance tests with Agatesedge staff, add the date and outcome here.]**

### 4.6.4 Defects found and fixed

Testing found 12 defects, all of which were fixed and re-tested. The most important are listed below.

**Table 4.8: Main defects found during testing**

| ID | Found by | Severity | Defect | Fix |
|---|---|---|---|---|
| D-01 | Integration test | Critical | If a customer cancelled an unpaid order at the moment its payment was being confirmed, a paid order could be cancelled without a refund. | Each shipment is cancelled only if it is still awaiting payment; otherwise the cancellation is refused. |
| D-02 | Design review | High | Payments created in simulation mode could still be confirmed after real payments were switched on. | The simulator refuses to confirm anything unless simulation mode is on. |
| D-03 | Design review | High | Very large orders (above about ₦21.47 million) overflowed the 32-bit money columns. | A single-amount limit of ₦20,000,000 is enforced on prices, orders and payouts. |
| D-04 | Design review | Medium | Banning a vendor's owner left the store open, so its products could still be bought. | A ban also suspends the owner's store. |
| D-08 | Fresh-install test | High | On a production server, uploaded photos were not served. | Uploads are stored outside the build folder and served by a dedicated route. |
| D-10 | Site-wide check | Medium | Some account and dashboard pages scrolled sideways on phones. | Grids changed to a single shrinkable column on small screens. |

## 4.7 Deployment

The system is deployed on managed cloud services, so no servers need to be administered (Figure 4.20):

- **Vercel** hosts the application. Static parts of pages are served from its global network, and dynamic parts run as serverless functions in London, the closest region to Nigeria.
- **Neon** provides the managed PostgreSQL database in the same region.
- **Vercel Blob** stores product photos and store logos.
- **Flutterwave** processes payments and transfers, and sends webhooks to the application.

![Figure 4.20: Production deployment](../../docs/diagrams/png/deployment-production.png)

*Figure 4.20: Production deployment architecture*

Every deployment runs the same steps automatically: it applies any new database migrations, creates the default settings, category tree, brands and first administrator account if they do not yet exist, and then builds the application. A health-check address (`/api/health`) confirms that the application can reach the database.

**Table 4.9: Access details for assessment**

| Item | Value |
|---|---|
| Live application | **[CONFIRM: live URL, e.g. https://agatesedge.vercel.app]** |
| Source code (GitHub) | https://github.com/cypriansinachi/agatesedge **[CONFIRM: make sure the grading committee can access it]** |
| Administrator account for assessors | **[CONFIRM: email and password to give the committee]** |
| Payment mode | **[CONFIRM: "Simulated payments" or "Flutterwave test mode"]** |
