# 5. Testing

This document describes how Agatesedge is verified against the requirements in [01-requirements.md](01-requirements.md): the test strategy and levels, the test environment and data, the automated test suites, the manual user-acceptance test cases (one or more per functional requirement), the verification method for each non-functional requirement, the automated test results and the defects found during testing.

---

## 5.1 Test Strategy

Testing follows the **test pyramid**: many fast, isolated tests of pure logic at the base; fewer, slower tests that exercise services against a real database in the middle; a small number of end-to-end browser tests at the top; and manual user-acceptance testing against the requirements. The layered architecture (see [02-architecture.md](02-architecture.md)) was designed to make this possible: business rules live in pure domain functions, services receive their database client as a parameter, and the payment provider sits behind the `PaymentGateway` interface with a simulated implementation.

| Level | Tool and location | Scope | What is verified | Runs against |
|---|---|---|---|---|
| Unit | Vitest, project `unit` (`tests/unit/*.test.ts`, 9 files) | Pure functions in `src/server/domain/*` and `src/lib/*` | Money conversion and basis-point rounding; order splitting, shipping and commission; the shipment state machine and order-status derivation; wallet balances and payout validation; specification-template filtering; webhook signature checking and the payment simulator; formatting helpers; Zod validators; the service request rule table, service price labels and service validators | Node.js only. The database URL points at a closed port, so a unit test can never reach a database |
| Integration | Vitest, project `integration` (`tests/integration/*.test.ts`, 9 files) | Services and Route Handlers with their transactions | Checkout → payment confirmation → stock, order status and ledger; idempotent and concurrent confirmation; tampered amounts; overselling; webhook and callback handlers; fulfilment and cancellations; payouts and their concurrency; reviews; vendor onboarding; production-hardening rules; the service request workflow, its permissions and service visibility | A dedicated PostgreSQL 16 database (`voltmart_test`). A global setup applies all migrations with `prisma migrate deploy`; every test starts from truncated tables; files run one at a time; `PAYMENTS_SIMULATED=true`, so the simulated gateway replaces Flutterwave |
| End-to-end | Playwright, project `e2e` (`tests/e2e/*.spec.ts`, 6 files) | Complete user journeys in Chromium | Role-based access; administrator approval of a vendor, a product and a payout; dashboard KPIs; a multi-vendor purchase with the payment simulator; retry of a failed payment; vendor shipping and delivery; product creation with image upload; inventory stock edit; table tools, CSV export and theme; hiring an engineer from request to review, and publishing a service | The running development server with the seeded database and `PAYMENTS_SIMULATED=true` |
| Documentation capture | Playwright, project `docs` (`tests/e2e/screenshots.spec.ts`) | User-manual screenshots | Walks through the main screens of every role at 1440 × 900 (light theme, reduced motion) plus three dark-theme screens, and saves the images used in [06-user-manual.md](06-user-manual.md) | Same as end-to-end |
| Static analysis | ESLint, TypeScript (`pnpm lint`, `pnpm typecheck`), production build (`pnpm build`) | Whole code base | Lint rules, type safety, and that every route builds with Partial Prerendering | — |
| User acceptance (manual) | Test cases in §5.4 | Every functional requirement | Observable behaviour from the user's point of view, including messages, notifications, theme and table tools | Local environment with seed data; Flutterwave test mode for payment-specific cases |

### 5.1.1 Why a real database for integration tests

The most important correctness properties of Agatesedge (no overselling, idempotent payment confirmation, no overdrawn wallets, no lost cancellations) depend on PostgreSQL behaviour: atomic conditional updates, row locks (`SELECT ... FOR UPDATE`), unique constraints and transaction rollback. Mocking the database would test the mocks rather than these properties. Integration tests therefore run against a dedicated PostgreSQL database. As a safeguard, the test harness (`tests/test-env.ts`) refuses any database URL whose database name does not contain "test" or that equals the development database, because the suite truncates every table.

### 5.1.2 Entry and exit criteria

| | Criteria |
|---|---|
| Entry | Code builds; database migrations apply cleanly; seed completes; unit tests pass. |
| Exit | All unit, integration and end-to-end tests pass; every manual test case has been executed; no open defects of severity *Critical* or *High*; every FR has at least one passing test case. |

Defect severity: **Critical** (money, stock or security integrity is violated, or a core flow is blocked), **High** (a requirement is not met, with no workaround), **Medium** (a requirement is partly met or has a workaround), **Low** (cosmetic, wording or minor inconvenience).

---

## 5.2 Test Environment

| Item | Configuration |
|---|---|
| Operating system | macOS / Linux / Windows (WSL 2) development machine |
| Runtime | Node.js 22 LTS, pnpm 9.15.9 |
| Database | PostgreSQL 16 (`postgres:16-alpine` via Docker Compose, host port 5433); databases `voltmart` (application, end-to-end tests) and `voltmart_test` (integration tests) |
| Email | Mailpit (SMTP on port 1025, web inbox at http://localhost:8025); disabled (`SMTP_HOST=""`) in Vitest runs |
| Payments | `PAYMENTS_SIMULATED=true` for automated tests and most manual tests; Flutterwave **test mode** keys and a tunnel (cloudflared or ngrok) for payment-specific manual tests (TC-16, TC-48, TC-50, TC-58 – TC-60, TC-64) |
| Browsers | Playwright Chromium (Desktop Chrome profile) for automated tests; Google Chrome, Mozilla Firefox and a mobile browser (or device emulation at 375 px width) for manual tests; operating-system light/dark appearance and "reduce motion" settings for TC-73 and TC-74 |
| Application | `pnpm dev` (http://localhost:3000) for functional tests; `pnpm build && pnpm start` for performance measurements |

### 5.2.1 Test data

The seed script (`pnpm db:seed`) produces the same data every time. All accounts use the password `Password123!`.

| Account | Role / state | Used for |
|---|---|---|
| `admin@demo.test` | Administrator | Administration test cases |
| `vendor1@demo.test` | Vendor, Gadget Hub Lagos (approved, default 10 % commission) | Vendor test cases |
| `vendor2@demo.test` | Vendor, TechNova Computers (approved, 8 % commission override, one payout awaiting approval) | Multi-vendor and commission cases |
| `vendor3@demo.test`, `vendor4@demo.test` | Vendors, Circuit Corner Electronics and PowerPlus Energy & Home (approved) | Additional vendors |
| `vendor5@demo.test` | Applicant, Sound & Vision Store (pending application) | Vendor approval cases |
| `customer@demo.test` | Customer (Chioma Okafor) with a default Lagos address and order history | Customer test cases |
| `tunde@demo.test`, `aisha@demo.test`, … | Further customers with addresses, order history and service requests | End-to-end purchase and services tests, concurrency cases |
| `vendor8@demo.test` | Service provider, Brightline Electrical Services (4 services in Lagos and Ogun, requests at every stage) | Service provider test cases |
| `vendor9@demo.test` – `vendor11@demo.test` | Service providers SunHarvest Solar Installers (FCT and the North), SafeWatch Security Systems (South-South, Lagos, FCT), CoolPoint Cooling & Appliance Repairs (South-West) | Services directory, filter and end-to-end services tests |

Seeded platform settings: commission 10 %, hold period 3 days, shipping ₦2,500 per vendor shipment, free shipping from ₦500,000, minimum payout ₦5,000, manual product approval. The seed also contains one product pending review ("Samsung Galaxy Z Flip6 256GB") and one draft ("Nikon Z50 Mirrorless Camera Kit").

**Flutterwave test cards.** Payment-specific manual tests in Flutterwave test mode use the test cards, PINs and OTPs published on Flutterwave's official *Testing* page, https://developer.flutterwave.com/docs/testing (the "Successful Payments" table for TC-16 and the failed-payment cards for TC-17). Test cards only work with test-mode keys.

---

## 5.3 Automated Test Suites

| File | Focus | Tests |
|---|---|---|
| `tests/unit/flutterwave.test.ts` | Webhook `verif-hash` check; gateway selection and the payment simulator | 11 |
| `tests/unit/format.test.ts` | Slugs, order numbers, random suffixes, account masking, labels, dates | 6 |
| `tests/unit/ledger.test.ts` | Available/pending balances, hold release date, payout amount validation | 11 |
| `tests/unit/money.test.ts` | Naira formatting, basis points, naira–kobo conversion, discount percentage | 15 |
| `tests/unit/order-state.test.ts` | Every allowed and forbidden shipment transition; order-status derivation | 20 |
| `tests/unit/pricing.test.ts` | Multi-vendor split, commission, overrides, free-shipping threshold, totals | 12 |
| `tests/unit/specs.test.ts` | Specification template parsing and form filtering | 8 |
| `tests/unit/validators.test.ts` | Sign-up, product, phone, address, vendor application, payout, settings, review and shipping schemas | 27 |
| `tests/integration/checkout-payment.test.ts` | Split checkout, idempotent confirmation, failed/retried payments, unpaid cancellation | 14 |
| `tests/integration/payment-integrity.test.ts` | Amount and currency verification, duplicate/late attempts, cancel-versus-confirm race, overselling | 10 |
| `tests/integration/payment-routes.test.ts` | Webhook and redirect-callback Route Handlers | 10 |
| `tests/integration/fulfilment.test.ts` | Ship, deliver, hold release, state machine, authorisation, cancellation after payment | 13 |
| `tests/integration/payouts.test.ts` | Payout validation, reservation, concurrency, approval, rejection, transfer outcomes, sale-to-withdrawal | 14 |
| `tests/integration/reviews.test.ts` | Verified-purchase reviews, rating aggregate, hidden reviews, vendor replies | 5 |
| `tests/integration/vendor-onboarding.test.ts` | Application with bank resolution, approval, rejection, re-application, suspension | 8 |
| `tests/integration/hardening.test.ts` | Simulator lock-out, money limits, bans, moderation state checks | 5 |
| `tests/e2e/access-control.spec.ts` | Route protection for each role; applicant status | 4 |
| `tests/e2e/admin.spec.ts` | Vendor approval, product approval, payout, dashboard | 4 |
| `tests/e2e/customer-purchase.spec.ts` | Sign-in prompt, multi-vendor checkout and payment, payment retry | 3 |
| `tests/e2e/vendor-fulfilment.spec.ts` | Ship and deliver, list a product with an image, inventory edit | 3 |
| `tests/e2e/tables-theme.spec.ts` | Table sorting, search and filters; CSV export; theme | 3 |
| `tests/unit/service-request.test.ts` | Service request rule table (who may take which step from which status); service price labels; service, quote and date validation | 10 |
| `tests/integration/services.test.ts` | Request → quote → accept → complete → review with notifications; step order and permissions; area, duplicate and own-service rules; reopening after cancellation; visibility of paused, suspended and unapproved services; directory filters | 6 |
| `tests/e2e/services.spec.ts` | Guest browses and filters services; customer requests; engineer asks a question and quotes; customer replies and accepts (phone shown); engineer completes; customer reviews; engineer publishes a new service | 6 |

The identifiers used in §5.6 group closely related test functions into scenarios: **UT-01 – UT-25** (unit), **IT-01 – IT-41** (integration), **E2E-01 – E2E-23** (end-to-end) and **FI-01 – FI-09** (fresh-install launch journey, §5.6.5). The table tools, CSV export and theme (FR-49 – FR-51) are covered both by end-to-end tests E2E-15 – E2E-17 and by manual test cases TC-71 – TC-73; motion and reduced-motion behaviour (NFR-21) is verified manually (TC-74).

---

## 5.4 Manual and User-Acceptance Test Cases

Columns *Actual result* and *Status* are completed when the tests are executed. Unless stated otherwise, the database has been freshly seeded and `PAYMENTS_SIMULATED=true`. Button and message texts are quoted as they appear in the user interface.

### 5.4.1 Customer

| ID | Req. | Title | Preconditions | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|---|---|
| TC-01 | FR-01 | Register a customer account | Signed out; email not registered | 1. Open `/sign-up`.<br>2. Enter full name "Test Buyer", email ` buyer1@test.local ` (with surrounding spaces), password `Password123!` and the same confirmation.<br>3. Submit. | Account created with the trimmed, lower-cased email; the user is signed in and redirected to `/`; the header shows the account menu; role `customer`. | — | — |
| TC-02 | FR-01 | Registration and sign-in validation | Signed out | 1. Sign up with non-matching passwords.<br>2. Sign up with a 7-character password.<br>3. Sign in as `customer@demo.test` with a wrong password. | 1. "Passwords do not match". 2. "Password must be at least 8 characters". 3. Sign-in error; no session created. | — | — |
| TC-03 | FR-01 | Role-based landing page and sign-out | Seeded accounts | 1. Sign in as `vendor1@demo.test`.<br>2. Choose **Sign out** in the account menu; sign in as `admin@demo.test`.<br>3. Sign out; open `/account/orders`. | 1. Lands on `/vendor`. 2. Lands on `/admin`. 3. Redirected to `/sign-in?next=/account/orders`. | — | — |
| TC-04 | FR-02 | Browse categories and home rails | — | 1. Open `/`.<br>2. Click the "Phones & Tablets" tile under **Shop by category**. | Home shows the category tiles and the **Featured products**, **Price drops**, **Best sellers** and **New in stock** rails. The category page lists products from all its sub-categories. The pending "Samsung Galaxy Z Flip6 256GB" and the draft "Nikon Z50 Mirrorless Camera Kit" are not shown. | — | — |
| TC-05 | FR-03 | Keyword search | — | 1. Search "oraimo power".<br>2. Search "zzzzqq". | 1. Only products matching both words, with the count "… products for “oraimo power”". 2. "No products match your search". | — | — |
| TC-06 | FR-04 | Filter and sort | — | 1. Open `/products`.<br>2. Tick brand Samsung, enter a maximum price of 500000, tick condition New and in-stock; apply.<br>3. Sort "Price: low to high". | URL contains the filter parameters (for example `brand=samsung&max=500000&condition=NEW&stock=1`); every result satisfies them, in ascending price order. **Clear** removes the filters. | — | — |
| TC-07 | FR-04 | Pagination | — | 1. Open `/products`.<br>2. Go to page 2. | 24 products per page; page 2 shows different products; the total count is unchanged. | — | — |
| TC-08 | FR-05 | Product detail page | — | Open a discounted smartphone. | Gallery, price, struck-through compare-at price, stock, condition, warranty, delivery-fee and buyer-protection notes, **Sold by** card with **Visit store →**, **Description**, **Specifications** with units (for example "6.74 inches"), **Customer reviews** with distribution and **You may also like**. | — | — |
| TC-09 | FR-06 | Vendor storefront | — | 1. Open `/stores/gadget-hub-lagos`.<br>2. Open `/stores/sound-vision-store`. | 1. Store details and only Gadget Hub Lagos products. 2. Not found (store is pending). | — | — |
| TC-10 | FR-07 | Manage cart | Signed in as customer | 1. On a product page click **Add to cart** with quantity 3.<br>2. Add the same product with quantity 9.<br>3. In `/cart` change the quantity to 2.<br>4. Click **Remove**. | 1. "Added to cart"; the cart badge shows 3. 2. Quantity capped at 10 (or the stock). 3. Totals update. 4. "Your cart is empty". | — | — |
| TC-11 | FR-07 | Vendor cannot buy own product | Signed in as `vendor1@demo.test` | Add a Gadget Hub Lagos product to the cart. | "You cannot buy your own product"; cart unchanged. | — | — |
| TC-12 | FR-07 | Cart flags unavailable items | Customer has a vendor1 product in the cart | 1. As vendor1, set that product's stock to 0 in **Inventory**.<br>2. As customer, open `/cart`. | Item flagged "Out of stock"; "Please fix the highlighted items before checking out." and checkout refused. | — | — |
| TC-13 | FR-08 | Wishlist | Signed in as customer | 1. On a product page click **Save to wishlist**.<br>2. Open **Wishlist** in the account menu.<br>3. Click **Saved** on the product page. | 1. "Saved to wishlist"; the button shows **Saved**. 2. Product listed. 3. "Removed from wishlist". | — | — |
| TC-14 | FR-09 | Address book | Signed in as a new customer | 1. **Add address** with phone "12345".<br>2. Add a valid Lagos address.<br>3. Add a second address marked default.<br>4. **Delete** the default address. | 1. "Enter a valid Nigerian phone number". 2. Saved and marked **Default**. 3. Only the new address is default. 4. The remaining address becomes default. | — | — |
| TC-15 | FR-10 | Multi-vendor checkout and split | Cart: one Gadget Hub Lagos item (< ₦500,000) and one TechNova Computers item | 1. In `/cart` click **Proceed to checkout**.<br>2. Select the address and click **Pay ₦…**. | Cart notes "items from 2 sellers". Checkout shows "Shipment 1 · Gadget Hub Lagos" and "Shipment 2 · TechNova Computers", each with ₦2,500 delivery, and the grand total. The database holds one `order` (`PENDING_PAYMENT`, address snapshot) and two `vendor_order` rows with `commissionBps` 1000 and 800. | — | — |
| TC-16 | FR-11 | Successful payment with a Flutterwave test card | `PAYMENTS_SIMULATED=false`; test keys configured | 1. Click **Pay ₦…**.<br>2. On Flutterwave's page pay with a successful test card from the Testing page (§5.2.1). | "Payment successful!". Order `PAID`, shipments `PROCESSING`, stock reduced, purchased items removed from the cart, confirmation email in Mailpit, notifications for the customer and each vendor. | — | — |
| TC-17 | FR-11 | Failed payment and retry | Simulator enabled | 1. Click **Pay ₦…**, then **Simulate failed payment**.<br>2. Click **Try payment again**, then **Pay now (successful)**. | 1. "Payment failed"; payment `FAILED`; order `PAYMENT_FAILED`. 2. New payment reference; "Payment successful!"; order `PAID`. | — | — |
| TC-18 | FR-11 | Cancel unpaid order | An order awaiting payment | 1. On the order page click **Cancel order** and confirm.<br>2. Submit the cancel action for a `PAID` order (the button is not shown). | 1. Order and shipments `CANCELLED`; timeline "Cancelled by customer". 2. "Only unpaid orders can be cancelled here". | — | — |
| TC-19 | FR-12 | Order history and tracking | Seeded customer | 1. Open **My orders**.<br>2. Open an order with a shipped shipment. | Orders newest first with status. Detail shows each "Shipment n · <store>" with status, items, "Carrier: … · Tracking no. …" and a time-stamped timeline. | — | — |
| TC-20 | FR-13 | Confirm delivery | A shipment in `SHIPPED` | Click **I've received this shipment**, then **Yes, I received it**. | Shipment `DELIVERED`; timeline "Delivery confirmed by customer"; vendor notified; **Write a review** appears. Not offered for shipments that are not shipped. | — | — |
| TC-21 | FR-14 | Review a delivered item | A delivered and an undelivered item | 1. Click **Write a review**, choose 5 stars, enter a comment, click **Submit review**.<br>2. Submit another review for the same item (action submitted directly).<br>3. Try to review the undelivered item. | 1. "Reviewed 5★"; rating count increases; vendor notified. 2. "You have already reviewed this item". 3. "You can review items after they are delivered". | — | — |
| TC-22 | FR-15 | Notifications | After TC-16 or TC-17 | 1. Open the bell in the header.<br>2. Open **Notifications** in the account area; mark all as read.<br>3. Open Mailpit. | 1. Unread count and recent notifications. 2. Unread count 0. 3. Branded transactional emails. | — | — |
| TC-23 | FR-16 | Update profile | Signed in | 1. In **Profile** change the full name and click **Save changes**.<br>2. Try a 1-character name. | 1. "Profile updated"; the account menu shows the new name. 2. Validation error. | — | — |

### 5.4.2 Vendor

| ID | Req. | Title | Preconditions | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|---|---|
| TC-24 | FR-17 | Apply to sell with bank verification | Signed in as the customer from TC-01 | 1. Open `/sell`.<br>2. Fill **Store details** and **Contact & location**; under **Payout bank account** select a bank, enter 10 digits and click **Verify**.<br>3. Click **Submit application**. | 2. "Account name: TEST ACCOUNT nnnn" (simulator). 3. "Application submitted! We'll review it shortly."; profile `PENDING` with the verified name; administrators notified. | — | — |
| TC-25 | FR-17 | Application validation | — | 1. Enter a 9-digit account number.<br>2. (Flutterwave mode) an account that cannot be resolved.<br>3. Open `/sell` as `admin@demo.test`.<br>4. As `vendor5@demo.test`, submit a second application. | 1. "Account number must be 10 digits (NUBAN)". 2. "We could not verify this bank account. Check the number and bank." 3. "Administrators can't open stores". 4. "You have already applied to sell on Agatesedge". | — | — |
| TC-26 | FR-18 | Application status and re-application | `vendor5@demo.test` pending | 1. As vendor5 open `/sell`.<br>2. As admin reject the application with a reason.<br>3. As vendor5 open `/sell`, correct and resubmit. | 1. "Application under review". 2. Vendor5 notified with the reason. 3. "Your previous application was not approved" with the reason; after resubmission `PENDING` again. | — | — |
| TC-27 | FR-19 | Vendor dashboard | Signed in as vendor1 | Open `/vendor`. | "Welcome back, Daniel"; **Gross sales**, **Available balance**, **Avg. order value**, **Rating**; **Sales — last 30 days**; **Top products**; **Recent orders**; **Inventory health**; alert linking to **Open the order queue** when orders await shipping. | — | — |
| TC-28 | FR-20 | Create a product with specifications | Signed in as vendor1 | 1. **Add product**.<br>2. Choose category "Smartphones"; fill **Product name**, **Full description**, **Selling price (₦)**, **Stock**, condition, warranty and the RAM, Storage and Screen size fields; add two JPEG images.<br>3. Click **Submit for review**. | Fields match the category template. Product saved as `PENDING_REVIEW` ("submitted for review"); administrators notified; not visible on the storefront. | — | — |
| TC-29 | FR-20 | Product form validation | Signed in as vendor1 | Try in turn: compare-at price lower than the price; a PDF as image; a 5 MB image; seven images; no image with **Submit for review**; an SKU already used; a price of 25000000. | Respectively: "Compare-at price must be higher than the selling price"; "Only JPG, PNG, WEBP or GIF images are allowed"; "Images must be 4MB or smaller"; "You can upload up to 6 images"; "Add at least one product image"; "You already have a product with this SKU"; "Selling price (₦) cannot exceed ₦20,000,000". | — | — |
| TC-30 | FR-21 | Product lifecycle | Signed in as vendor1 | 1. **Save as draft** a new product.<br>2. Edit the price of an `ACTIVE` product, **Save changes**.<br>3. **Archive** an `ACTIVE` product.<br>4. **Delete** a product that has orders.<br>5. **Delete** the draft. | 1. Draft saved. 2. Stays `ACTIVE` (no re-review) with the new price. 3. Hidden from the storefront. 4. "Products with orders cannot be deleted. Archive it instead." 5. Removed. | — | — |
| TC-31 | FR-22 | Inventory and low stock | Signed in as vendor1 | 1. In **Inventory** set **Stock quantity** to 1 and click **Save stock**.<br>2. Show low-stock items only.<br>3. Enter −1. | 1. "Stock updated". 2. Product listed; dashboard low-stock count includes it. 3. Validation error. | — | — |
| TC-32 | FR-23 | Order queue and detail | Signed in as vendor1 | 1. In **Orders** filter "Processing" and search an order number.<br>2. Click **Fulfil**.<br>3. Open the URL of a vendor2 shipment. | 1. Only matching orders. 2. "Ready to ship", **Items to ship**, **Ship to**, notes and **Earnings** ("You receive"). 3. Not found. | — | — |
| TC-33 | FR-24 | Ship a shipment | A processing shipment | **Mark as shipped**, choose **Courier** "GIG Logistics", enter a **Tracking number**, **Confirm shipment**. | "Marked as shipped — the customer has been notified"; tracking shown; customer notified and emailed. | — | — |
| TC-34 | FR-24 | Cancel a paid shipment | A processing shipment | **Cancel order**, enter a reason, confirm **Cancel order**. | "Order cancelled and stock restored"; `REVERSAL` entry; `refundRequired = true`; administrators notified; customer notified and emailed. | — | — |
| TC-35 | FR-24 | Invalid transitions | Shipments in `SHIPPED` and `DELIVERED` | 1. Submit a cancellation for the shipped shipment (action submitted directly).<br>2. Submit "ship" for the delivered shipment.<br>3. Double-submit **Confirm shipment** quickly. | 1. "Cannot change shipment status from SHIPPED to CANCELLED". 2. Refused. 3. Only one transition applied. | — | — |
| TC-36 | FR-25 | Earnings hold and release | A shipped vendor1 shipment | 1. Note balances in **Earnings**.<br>2. **Mark as delivered** → **Mark delivered**.<br>3. As admin set **Hold period (days)** to 0; deliver another shipment. | 1–2. Entries change from "Held until delivery" to a date 3 days after delivery; **Available to withdraw** unchanged until then. 3. Available immediately. | — | — |
| TC-37 | FR-26 | Request a payout | vendor1 with ≥ ₦5,000 available | In **Payouts** enter 5000 in **Amount (₦)**, **Request payout**. | "Payout requested. You'll be notified when it's processed."; reference `PO-…`; available balance reduced; administrators notified. | — | — |
| TC-38 | FR-26 | Invalid and concurrent payout requests | vendor1 | 1. Request ₦100.<br>2. Request more than available.<br>3. In two tabs request the full balance at once. | 1. "The minimum payout is ₦5,000". 2. "Amount exceeds your available balance". 3. Exactly one succeeds. | — | — |
| TC-39 | FR-27 | Reply to a review | A review of a vendor1 product | 1. In **Reviews** **Reply to review**, write a reply, **Post reply**.<br>2. As vendor2 submit a reply to the same review id. | 1. "Reply saved"; shown on the product page. 2. "You are not allowed to perform this action". | — | — |
| TC-40 | FR-28 | Store and bank settings | Signed in as vendor1 | 1. Change **About your store**, upload a logo, **Save profile**.<br>2. Verify another account and **Update bank account**.<br>3. Enter an invalid account. | 1. "Store settings saved". 2. "Bank details verified and saved". 3. Error; previous details kept. | — | — |

### 5.4.3 Administrator

| ID | Req. | Title | Preconditions | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|---|---|
| TC-41 | FR-29 | Admin dashboard | Signed in as admin | Open `/admin`. | "Marketplace overview" with **GMV**, **Commission earned**, **Paid orders**, **Customers**, **Active vendors**; **Action needed**; 30-day sales chart; **Top vendors**; **Sales by category**; **Recent orders**; **Recent admin activity**. | — | — |
| TC-42 | FR-30 | Approve a vendor application | `vendor5@demo.test` pending | In **Vendors** filter Pending, open Sound & Vision Store, **Approve** → **Approve vendor**. | "Vendor approved"; store `APPROVED`; role `vendor`; audit `vendor.approve`; notification and email; vendor5 can open `/vendor`. | — | — |
| TC-43 | FR-30 | Reject, suspend and reinstate | Approved vendor2 with live products | 1. Reject an application with reason "bad".<br>2. **Suspend store** for vendor2 with a reason.<br>3. As a customer with a vendor2 item in the cart, open the cart and the store page.<br>4. **Reinstate store**. | 1. Reason must be at least 5 characters. 2. "Vendor suspended — their products are hidden". 3. Item flagged "This item is no longer available"; store not found; vendor2 is sent from `/vendor` to `/sell` ("Your store is suspended"). 4. Products visible again. Audit entries recorded. | — | — |
| TC-44 | FR-30 | Commission override | — | 1. Set Gadget Hub Lagos **Custom commission (%)** to 5, **Save commission**.<br>2. Order a Gadget Hub Lagos item.<br>3. **Reset to platform default**. | 2. New shipment `commissionBps = 500`; earlier shipments unchanged. 3. "Using platform default commission". | — | — |
| TC-45 | FR-31 | Product moderation and featuring | Pending "Samsung Galaxy Z Flip6 256GB" | 1. In **Products** (pending review) **Approve**.<br>2. Open another pending product, **Reject**, enter a reason, **Reject product**.<br>3. On a live product **Take down** with a reason.<br>4. **Feature** a live product.<br>5. Submit an approval for an archived product (action submitted directly). | 1. "Product approved and live". 2. "Product rejected"; reason shown to the vendor. 3. Removed from the storefront. 4. Appears in **Featured products**. 5. Refused ("… product cannot be approved"). Audit entries recorded. | — | — |
| TC-46 | FR-32 | Categories and brands | Signed in as admin | 1. **Create category** "Smart Watches" under "Phones & Tablets" with **Spec template (JSON)** `[{"key":"strap","label":"Strap","type":"text"}]`.<br>2. Save invalid JSON as the template.<br>3. Create a category under "Smart Watches".<br>4. Try to delete "Smartphones".<br>5. **Add brand** "Samsung". | 1. Saved; vendors see a "Strap" field. 2. Error describing the expected format. 3. "Categories can only be nested two levels deep". 4. Not deletable ("Cannot delete"). 5. "A brand with this name already exists". | — | — |
| TC-47 | FR-33 | Cancel a shipment and record a refund | A processing shipment | 1. On the order page **Cancel shipment**, enter a reason, confirm.<br>2. Filter **Orders** by refunds required.<br>3. **Mark refund processed**. | 1. "Shipment cancelled"; vendor notified "Order cancelled by admin". 2. Order listed. 3. "Refund recorded"; timeline "Refund processed"; audit `order.refund`. | — | — |
| TC-48 | FR-33 | Re-verify a pending payment | Flutterwave mode; a paid order whose redirect was closed, no webhook tunnel | **Re-verify** the pending payment. | Payment verified by reference; order `PAID` (or the reported status is shown). | — | — |
| TC-49 | FR-34 | Approve a payout manually | A requested payout | **Mark paid manually** → **Mark as paid**. | "Payout marked as paid"; `PAID`, method manual; vendor notified and emailed; audit `payout.paid`. | — | — |
| TC-50 | FR-34, FR-44 | Approve a payout by transfer | A requested payout | **Pay via Flutterwave** → **Send transfer**. | Simulator: "Payout marked as paid". Flutterwave: "Transfer initiated"; `PROCESSING`, then `PAID` (or `FAILED` with funds returned) after the `transfer.completed` webhook. | — | — |
| TC-51 | FR-34 | Reject a payout | A requested payout | 1. **Reject**, enter a reason, **Reject payout**.<br>2. Submit an approval for the same payout. | 1. "Payout rejected and funds returned"; `PAYOUT_REVERSAL`; vendor notified. 2. "This payout is no longer awaiting approval". | — | — |
| TC-52 | FR-35 | Ban and unban a user | vendor3 signed in elsewhere | 1. In **Users** **Ban** vendor3 with a reason, **Ban user**.<br>2. Reload vendor3's browser; try to sign in.<br>3. Check Circuit Corner Electronics in **Vendors** and the storefront.<br>4. **Unban** vendor3.<br>5. Try to ban yourself or another admin. | 1. "User banned and signed out"; audit `user.ban`. 2. Signed out; sign-in refused. 3. Store `SUSPENDED` ("Owner account banned: …"); products hidden. 4. "User unbanned"; the store stays suspended until **Reinstate store**. 5. Refused. | — | — |
| TC-53 | FR-35 | Change roles | — | 1. Set role `vendor` for a customer without an approved store, **Save**.<br>2. Change your own role.<br>3. Promote a customer to `admin` and sign in as that user. | 1. "Only users with an approved store can be vendors. Approve their application instead." 2. Not offered. 3. The user can open `/admin`; audit `user.role`. | — | — |
| TC-54 | FR-36 | Hide and restore a review | A visible review | 1. In **Reviews** **Hide**.<br>2. **Unhide**. | 1. "Review hidden"; removed from the product page; rating recomputed; audit `review.hide`. 2. "Review restored". | — | — |
| TC-55 | FR-37 | Platform settings | Signed in as admin | 1. Enter 60 in **Default commission (%)**.<br>2. Commission 12, **Flat shipping fee** 3000, **Free shipping threshold** 100000, **Minimum payout** 10000, **Hold period (days)** 0, tick **Auto-approve new products**; **Save settings**.<br>3. Place an order; submit a product. | 1. "Commission cannot exceed 50%". 2. "Settings saved"; audit `settings.update` with before/after values. 3. New fee and threshold apply; new shipments of vendors without an override use 1,200 bps; the product becomes `ACTIVE` immediately. | — | — |
| TC-56 | FR-38 | Audit log | After TC-42 – TC-55 | Open **Audit log**; choose a payout action in the **Action** filter. | Entries list time, actor, action, entity and details, newest first; only the chosen action group is shown. | — | — |

### 5.4.4 System behaviour (payments, settlement, security)

| ID | Req. | Title | Preconditions | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|---|---|
| TC-57 | FR-39 | Payment initialisation and availability re-check | Customer cart ready | 1. Click **Pay ₦…**.<br>2. Leave a second order unpaid; have the vendor archive one of its products; click **Pay ₦…** on that order's page. | 1. `payment` `PENDING` with `txRef = <orderNumber>-XXXX`, `amountKobo = totalKobo` and a checkout URL. 2. "… is no longer available in the quantity ordered"; no new payment. | — | — |
| TC-58 | FR-40 | Webhook replay is idempotent | Flutterwave mode with tunnel; an order already `PAID` | Replay the same `charge.completed` webhook twice. | HTTP 200 `{"received":true,"result":"already_paid"}`; nothing new written. | — | — |
| TC-59 | FR-40 | Webhook with invalid signature | — | `POST /api/webhooks/flutterwave` with `verif-hash: wrong`. | HTTP 401 `{"error":"Invalid signature"}`; no changes. | — | — |
| TC-60 | FR-40 | Forged redirect is not trusted | Flutterwave mode; an unpaid order | Open `/api/payments/flutterwave/callback?status=successful&tx_ref=<txRef>&transaction_id=999999`. | Verification fails; "Confirming your payment…" (pending); order stays unpaid. | — | — |
| TC-61 | FR-41 | No overselling of the last unit | Product with stock 1; customers A and B | 1. A and B both reach the payment simulator.<br>2. A clicks **Pay now (successful)**.<br>3. B clicks **Pay now (successful)**. | A's shipment `PROCESSING`; B's shipment `CANCELLED` ("Out of stock when payment was confirmed") with `refundRequired`; administrators notified; stock 0, never negative. | — | — |
| TC-62 | FR-42 | Commission and ledger posting | After TC-15 and payment | Inspect each vendor's **Earnings**. | Gadget Hub Lagos: sale = subtotal + ₦2,500, commission −10 % of subtotal; TechNova −8 %; both "Held until delivery"; sum = shipment net. | — | — |
| TC-63 | FR-43 | Order status derived from shipments | A paid order with two shipments | 1. Deliver the first shipment.<br>2. Cancel or deliver the second. | 1. Order stays `PAID`. 2. `COMPLETED` (all cancelled → `CANCELLED`). | — | — |
| TC-64 | FR-44 | Failed transfer returns funds | Flutterwave mode; processing payout whose transfer fails | Receive (or replay) the `transfer.completed` webhook. | Payout `FAILED`; one `PAYOUT_REVERSAL`; vendor notified; a replay adds nothing. | — | — |
| TC-65 | FR-45 | Email failure does not break business flows | `docker compose stop mailpit` | Complete a purchase. | Order `PAID`; in-app notifications created; log "[email] failed to send"; no error shown. Restart Mailpit afterwards. | — | — |
| TC-66 | FR-46 | Route protection by role | — | 1. Signed out, open `/vendor`.<br>2. As customer open `/admin` and `/vendor`.<br>3. As vendor1 open `/admin`.<br>4. As a suspended vendor open `/vendor`. | 1. `/sign-in?next=/vendor`. 2. "Access denied". 3. "Access denied". 4. Redirect to `/sell`. | — | — |
| TC-67 | FR-46 | Ownership checks (insecure direct object reference) | Two customers, two vendors | 1. As vendor1 submit the ship form with a vendor2 `vendorOrderId` (developer tools).<br>2. As customer A open B's order URL.<br>3. As A submit delivery confirmation for B's shipment. | 1. "You are not allowed to perform this action". 2. Not found. 3. Refused. | — | — |
| TC-68 | FR-47 | Payment simulator and lock-out | `PAYMENTS_SIMULATED=true` | 1. **Pay ₦…**.<br>2. On "Simulated payment gateway" use **Pay now (successful)** (other orders: **Simulate failed payment**, **Cancel and return to store**).<br>3. Leave an order awaiting a simulated payment, restart with `PAYMENTS_SIMULATED=false`, open the simulator's success link again. | 1. `/checkout/simulate`. 2. "Payment successful!", "Payment failed", "Payment cancelled". 3. Not confirmed; the order stays unpaid. | — | — |
| TC-69 | FR-48 | Image storage drivers | — | Upload a product image with `STORAGE_DRIVER=local`, then with `cloudinary`. | Stored at `uploads/products/<uuid>.<ext>` and served from `/media/products/<uuid>.<ext>`, then at `https://res.cloudinary.com/...`; displayed in both cases. | — | — |
| TC-70 | FR-10, FR-26 | Single-amount limit | Seeded settings | 1. Order 10 × a ₦2,500,000 product and click **Pay ₦…**.<br>2. As a vendor request a payout above ₦20,000,000.<br>3. As admin enter 25000000 as **Minimum payout**. | 1. "Orders are limited to ₦20,000,000. Please split your purchase into smaller orders."; no order created. 2. Refused ("… cannot exceed ₦20,000,000"). 3. Validation error. | — | — |

### 5.4.5 Interface features: tables, export, theme and motion

| ID | Req. | Title | Preconditions | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|---|---|
| TC-71 | FR-49 | Sort, filter, search and page size | Signed in as admin | 1. In **Orders** choose **Status** "Paid".<br>2. Click the **Total** column header twice.<br>3. Type part of an order number in the search box.<br>4. Choose 10 in **Rows per page**; go to page 2.<br>5. Copy the URL into a new tab.<br>6. Edit the URL to `sort=password`. | 1. Only paid orders. 2. Ascending, then descending (arrow icon; `aria-sort`); a third click restores the default order. 3. The list updates as you type (about 0.3 s after typing stops). 4. 10 rows, numbered pagination. 5. The same view is reproduced. 6. The unknown sort key is ignored (default order). The same tools work on the vendor tables (products, inventory, orders, earnings, payouts, reviews) and the admin tables (vendors, products, orders, payouts, users, reviews, audit log). | — | — |
| TC-72 | FR-50 | CSV export | vendor1 and admin accounts | 1. As admin, in a filtered and sorted **Orders** view click **Export CSV**.<br>2. Open the file in a spreadsheet.<br>3. As vendor1 export **Orders**; then open `/api/export/admin-orders`.<br>4. Signed out, open `/api/export/vendor-orders`.<br>5. Give a product the name `=HYPERLINK("x")` and export products. | 1. `voltmart-admin-orders-<date>.csv` downloads with the same filter and sort as the screen (at most 5,000 rows). 2. Naira sign and names display correctly (UTF-8 with BOM). 3. Only vendor1's own orders; the admin export returns HTTP 403. 4. HTTP 401. 5. The cell starts with an apostrophe and is shown as text, not executed as a formula. | — | — |
| TC-73 | FR-51 | Light, dark and system theme | Any page | 1. Set the operating system to dark mode and open Agatesedge in a fresh browser profile.<br>2. Use the theme menu (**Change theme**) in the header and choose **Dark**; reload.<br>3. Choose **System**.<br>4. Repeat in the Vendor Center top bar and on the sign-in page. | 1. Agatesedge opens in the light theme (the default). 2. Dark theme, kept after reload (stored in the browser). 3. Follows the OS (dark). 4. Same behaviour; status badges and charts remain legible in both themes. | — | — |
| TC-74 | NFR-21 | Motion and reduced motion | — | 1. Open the home page and a product page from a product card.<br>2. Enable the operating system's "reduce motion" setting and repeat. | 1. Cards fade up in sequence; the product image morphs from the card into the product page; skeletons shimmer while loading. 2. No entrance animations, image morph or shimmer; content appears immediately. | — | — |

### 5.4.6 Services

Use `customer@demo.test` and `vendor8@demo.test` (Brightline Electrical Services, Lagos and Ogun) unless stated otherwise.

| ID | Req. | Title | Preconditions | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|---|---|
| TC-75 | FR-52 | Browse and filter services | Signed out | 1. Click **Services** in the header.<br>2. Click the **Solar & inverters** chip, choose **State** "Kano" and click **Search**.<br>3. Search for "brightline".<br>4. Open "House wiring and rewiring". | 1. "Hire an engineer" with eight category tiles (photo and count) and a grid of service cards. 2. Only solar services whose provider covers Kano; the heading names the category. 3. Brightline's four services. 4. Price "From ₦350,000 per 3-bedroom flat", duration, "Covers Lagos, Ogun", description, reviews, provider card (12 years of experience, qualifications, jobs completed) and "Sign in to request". | — | — |
| TC-76 | FR-53 | Request a service | Signed in as `customer@demo.test` | 1. On "Electrical safety inspection and earthing test", fill the job, address, city, state "Lagos" and phone; **Send request**.<br>2. Repeat for the same service.<br>3. On a Brightline service choose a state it does not cover (edit the form in developer tools to send "Kano").<br>4. As `vendor8@demo.test` try to request your own service. | 1. Redirected to the request page: "Request sent to Brightline Electrical Services", reference `SR-…`, status "Awaiting quote"; vendor8 gets a notification and an email. 2. "You already have an open request for this service (SR-…)." 3. "Brightline Electrical Services doesn't work in Kano…". 4. The page shows "This is your service" instead of the form. | — | — |
| TC-77 | FR-56, FR-57 | Provider quotes and messages | Request from TC-76 | 1. As vendor8 open **Service requests**, filter **New**, click **Reply**.<br>2. Send a message asking a question.<br>3. **Send quote** with ₦40,000, a message and a date next week.<br>4. Click **Revise quote** and change the price. | 1. Customer name, address, phone and email are shown; the Vendor Center dashboard shows "… new service requests waiting for a quote". 2. Message appears in the thread; the customer is notified. 3. Status "Quote sent"; a "Quote: ₦40,000 · proposed date …" message is added; the customer is notified. 4. The quote card and a "Revised quote: …" message show the new price. | — | — |
| TC-78 | FR-54 | Customer accepts, provider completes, customer reviews | Quote from TC-77 | 1. As the customer open the request and click **Accept quote**, confirm.<br>2. As vendor8 click **Mark as completed**, confirm.<br>3. As the customer choose 4 stars, write a review, **Post review**.<br>4. Try to post a second review (reload). | 1. Status "Booked"; vendor8's phone number and email appear in the provider card. 2. Status "Completed"; the service's job count increases. 3. "Thanks for your review"; the review is shown and the service rating is updated. 4. No review form; "Your review" is shown. | — | — |
| TC-79 | FR-54, FR-56, FR-57 | Decline and cancel | Two new requests | 1. As vendor8 **Decline** one request with a reason.<br>2. As the customer **Cancel request** on the other with a reason.<br>3. Try to send a message on either. | 1. Status "Declined"; the customer sees the reason. 2. Status "Cancelled"; vendor8 is notified with the reason. 3. "This request is closed, so the conversation is read-only." | — | — |
| TC-80 | FR-55, FR-28 | Provider manages services | Signed in as vendor8 | 1. **My services** → **Offer a service**; choose "Fixed price" without a price; save.<br>2. Enter a price, tick two states, **Publish service**.<br>3. **Pause** it, then search for it on `/services`; **Resume**.<br>4. **Delete** a service that has requests.<br>5. In **Store settings** set years of experience and qualifications. | 1. The browser asks for the price; if the form is submitted without it, the server replies "Enter a price, or choose \"Quote after assessment\"". 2. "Your service is live"; it appears on `/services`. 3. Not listed while paused; listed again after resuming. 4. Refused: "Customers have requested this service, so it can't be deleted. Pause it instead." 5. Shown on the store page and service pages. | — | — |
| TC-81 | FR-58 | Administrator suspends a service | Signed in as admin | 1. **Services** → **Suspend** a live service with a reason.<br>2. As the provider open the service and try **Resume**.<br>3. As admin **Reinstate** it.<br>4. Open the **Requests** tab and filter "Completed". | 1. Status "Suspended"; hidden from `/services`; provider notified; audit entry `service.suspend`. 2. No Resume button; the reason is shown. 3. Live again; audit entry `service.reinstate`. 4. Only completed requests, with provider, customer and quote. | — | — |
| TC-82 | FR-59, FR-46 | Request access and step order | Two customers, two providers | 1. As another customer open `/account/services/<id>` of someone else's request.<br>2. As another provider open `/vendor/service-requests/<id>` of vendor8's request.<br>3. Open the same quoted request in two tabs as the customer and click **Accept quote** in both. | 1. and 2. "Page not found". 3. The second acceptance is refused ("This request is booked and can no longer be changed that way." or "This request was updated in the meantime…"); one acceptance notification is sent. | — | — |

### 5.4.7 Requirement coverage summary

| Requirement | Manual test cases | Automated tests (§5.6) |
|---|---|---|
| FR-01 | TC-01 – TC-03 | UT-18; every E2E test signs in |
| FR-02 | TC-04 | E2E-06 |
| FR-03 | TC-05 | E2E-09 – E2E-11 (product search) |
| FR-04 | TC-06, TC-07 | — |
| FR-05 | TC-08 | UT-10, UT-17 |
| FR-06 | TC-09 | — |
| FR-07 | TC-10 – TC-12 | IT-03, E2E-09, E2E-10 |
| FR-08 | TC-13 | — |
| FR-09 | TC-14 | UT-20, UT-21 |
| FR-10 | TC-15, TC-70 | UT-14, UT-15, IT-01 – IT-03, IT-33, E2E-10 |
| FR-11 | TC-16 – TC-18 | IT-06, IT-07, IT-09, IT-14, IT-19, E2E-10, E2E-11 |
| FR-12 | TC-19 | E2E-10 |
| FR-13 | TC-20 | IT-20 |
| FR-14 | TC-21 | UT-22, IT-29 |
| FR-15 | TC-22 | — |
| FR-16 | TC-23 | — |
| FR-17 | TC-24, TC-25 | UT-02, UT-20, UT-21, IT-30 |
| FR-18 | TC-26 | IT-31, E2E-04, E2E-05 |
| FR-19 | TC-27 | E2E-12 |
| FR-20 | TC-28, TC-29 | UT-16, UT-19, E2E-13 |
| FR-21 | TC-30 | E2E-13 |
| FR-22 | TC-31 | E2E-14 |
| FR-23 | TC-32 | E2E-12 |
| FR-24 | TC-33 – TC-35 | UT-11, UT-12, UT-22, IT-20, IT-21, IT-23, E2E-12 |
| FR-25 | TC-36 | UT-04, UT-05, IT-20, IT-25, IT-28 |
| FR-26 | TC-37, TC-38, TC-70 | UT-06, UT-22, IT-24 – IT-26, IT-28, IT-34 |
| FR-27 | TC-39 | IT-29 |
| FR-28 | TC-40 | — |
| FR-29 | TC-41 | E2E-08 |
| FR-30 | TC-42 – TC-44 | IT-31, E2E-05 |
| FR-31 | TC-45 | IT-36, E2E-06, FI-04 |
| FR-32 | TC-46 | UT-17 |
| FR-33 | TC-47, TC-48 | IT-08, IT-22, IT-23 |
| FR-34 | TC-49 – TC-51 | IT-27, IT-28, E2E-07 |
| FR-35 | TC-52, TC-53 | IT-35 |
| FR-36 | TC-54 | IT-29 |
| FR-37 | TC-55 | UT-22 |
| FR-38 | TC-56 | — |
| FR-39 | TC-57 | IT-01, IT-07 |
| FR-40 | TC-58 – TC-60 | UT-01, IT-01, IT-04, IT-05, IT-08, IT-10 – IT-14, IT-16 – IT-19 |
| FR-41 | TC-61 | IT-01, IT-15 |
| FR-42 | TC-62 | UT-05, UT-08, UT-14, IT-01, IT-20 |
| FR-43 | TC-63 | UT-13, IT-20, IT-23 |
| FR-44 | TC-50, TC-64 | IT-18, IT-27 |
| FR-45 | TC-65 | — |
| FR-46 | TC-66, TC-67 | IT-03, IT-07, IT-09, IT-22, E2E-01 – E2E-03, E2E-09 |
| FR-47 | TC-68 | UT-02, IT-32, E2E-10, E2E-11 |
| FR-48 | TC-69 | E2E-13 (local driver) |
| FR-49 | TC-71 | E2E-15 |
| FR-50 | TC-72 | E2E-16 |
| FR-51 | TC-73 | E2E-17 |
| FR-52 | TC-75 | IT-40, IT-41, E2E-18 |
| FR-53 | TC-76 | IT-38, IT-39, E2E-19 |
| FR-54 | TC-78, TC-79 | UT-23, IT-38, IT-39, E2E-21, E2E-22 |
| FR-55 | TC-80 | UT-25, IT-40, E2E-23 |
| FR-56 | TC-77, TC-79 | UT-23, IT-38, E2E-20, E2E-22 |
| FR-57 | TC-77, TC-79 | IT-38, IT-39, E2E-20, E2E-21 |
| FR-58 | TC-81 | IT-40 |
| FR-59 | TC-82 | UT-23, IT-39 |

Requirements without automated tests (catalogue filters, storefront pages, wishlist, notifications, profile, store settings, audit log, email isolation, table tools, CSV export, theme) are covered by the manual test cases.

---

## 5.5 Verification of Non-Functional Requirements

| NFR | Verification method |
|---|---|
| NFR-01 Password hashing | Inspect `account.password`: a salted hash, never the password. |
| NFR-02 Session cookies | Browser developer tools: `HttpOnly`, `SameSite=Lax` (and `Secure` in production); 7-day session expiry. |
| NFR-03 Server-side authorisation | TC-66, TC-67, TC-72; IT-07, IT-09, IT-22, IT-29; E2E-01 – E2E-03. |
| NFR-04 Input validation | UT-18 – UT-22; TC-02, TC-14, TC-25, TC-29, TC-31, TC-38, TC-46, TC-55, TC-70, TC-71 (unknown sort key ignored). |
| NFR-05 Payment verification | UT-01; IT-04, IT-05, IT-10, IT-16, IT-17, IT-19, IT-32; TC-58 – TC-60. |
| NFR-06 Rate limiting | In a production build, more than 100 sign-in requests within one minute receive HTTP 429. |
| NFR-07 Upload restrictions | TC-29, TC-69; E2E-13. |
| NFR-08 No card data | Design review: card entry only on Flutterwave's hosted page; no card fields in the schema. |
| NFR-09 Integer money and limits | UT-07 – UT-09, UT-14, UT-19; IT-33, IT-34; TC-70. |
| NFR-10 Atomic transactions | Integration tests check that refused operations write nothing (for example IT-04, IT-24, IT-26). |
| NFR-11 Concurrency | IT-04, IT-14, IT-15, IT-26, IT-27; TC-35, TC-38, TC-61. |
| NFR-12 Auditability | TC-56; ledger entries are never deleted (IT-23, IT-27). |
| NFR-13 / NFR-14 Performance | The production build prerenders every route (Partial Prerendering). Lighthouse (mobile, simulated 4G) against `pnpm build && pnpm start` for `/`, `/products` and a product page. |
| NFR-15 Usability and accessibility | Checks at 375, 768 and 1280 px; keyboard-only navigation of sign-in, cart and checkout; Lighthouse accessibility; the E2E tests locate elements by accessible role and label; sortable headers expose `aria-sort` (TC-71). |
| NFR-16 Maintainability | `pnpm lint`, `pnpm typecheck` and `pnpm build` pass (§5.6). |
| NFR-17 Testability | Unit and integration suites run without network access to Flutterwave (§5.6). |
| NFR-18 Scalability | Design review: no in-process session or business state; serverless deployment. |
| NFR-19 Reliability | IT-18; TC-48, TC-65. |
| NFR-20 Portability | Fresh clone set up by following [07-deployment.md](07-deployment.md) §7.1. |
| NFR-21 Theme and motion accessibility | TC-73, TC-74; visual check that both themes are legible (light and dark screenshots in [06-user-manual.md](06-user-manual.md)). |
| NFR-22 Export security | TC-72 (scoping, 401/403, formula guard, row cap). |

---

## 5.6 Automated Test Results

### 5.6.1 Summary

Final run on 23 November 2026 on the development machine (macOS, Node.js 22, PostgreSQL 16 in Docker), with `PAYMENTS_SIMULATED=true` unless stated otherwise. Rows marked "20 Nov" were last run before the services module was added.

| Suite | Command | Files | Tests | Passed | Failed | Duration |
|---|---|---|---|---|---|---|
| Unit | `pnpm test:unit` | 9 | 120 | 120 | 0 | — |
| Integration | `pnpm test:integration` | 9 | 86 | 86 | 0 | — |
| Unit + integration (single run) | `pnpm test` | 18 | 206 | **206** | **0** | ~35 s |
| End-to-end, development server (20 Nov) | `pnpm test:e2e` | 5 | 17 | **17** | **0** | 1.4 min |
| End-to-end, production build (`next start`) | `E2E_BASE_URL=… pnpm test:e2e` | 6 | 23 | **23** | **0** | 46 s |
| Fresh-install launch journey (empty database, Vercel build steps, production server; 20 Nov) | `pnpm test:e2e:fresh` | 1 | 9 | **9** | **0** | 27 s (+ build) |
| Site-wide sweep (5 roles × desktop 1366 px and mobile 390 px, production build; 20 Nov) | ad-hoc Playwright crawler | — | 247 pages | **247** | **0** | — |
| Lint | `pnpm lint` | — | — | Clean | — | — |
| Type check | `pnpm typecheck` | — | — | Clean | — | — |
| Production build | `pnpm build` | — | — | Succeeds; every page uses Partial Prerendering | — | — |

### 5.6.2 Unit tests

| ID | File › group | Scenario (test functions) | Tests | Req. | Result |
|---|---|---|---|---|---|
| UT-01 | flutterwave › isValidWebhookSignature | Accepts the configured hash; rejects a wrong hash of the same length, a hash of different length, a missing or empty header; rejects everything when no hash is configured; reads `FLW_SECRET_HASH` by default | 6 | FR-40, NFR-05 | Pass |
| UT-02 | flutterwave › gateway selection and simulator | Simulator only when `PAYMENTS_SIMULATED=true`; local checkout URL with `tx_ref` and redirect; rejects non-simulator transaction ids; resolves 10-digit accounts at known banks only; simulated transfers map back to the payout reference | 5 | FR-47, FR-17 | Pass |
| UT-03 | format › format helpers | Slugs; `AE-yyMMdd-XXXXXX` order numbers; random suffixes; account masking; pluralise and title case; dates | 6 | FR-10, FR-28 | Pass |
| UT-04 | ledger › computeBalances | Null `availableAt` pending; passed or now available; future pending; credits, commission, payouts and reversals net correctly; empty ledger is zero | 5 | FR-25 | Pass |
| UT-05 | ledger › releaseDate | Adds the hold period; 0-day hold releases immediately | 2 | FR-25, FR-42 | Pass |
| UT-06 | ledger › validatePayoutAmount | Accepts amounts between minimum and available; rejects zero, negative, fractional, below-minimum and above-available amounts | 4 | FR-26 | Pass |
| UT-07 | money › formatNaira | Whole naira; two decimals with kobo; negative amounts; compact amounts | 4 | NFR-15 | Pass |
| UT-08 | money › applyBps | Applies a rate; rounds half away from zero; integer result; rejects non-integer amounts and out-of-range rates | 4 | FR-42, NFR-09 | Pass |
| UT-09 | money › naira–kobo conversion | Naira to integer kobo; no floating-point drift; rejects non-finite values; kobo to naira; percent ↔ basis points | 5 | NFR-09 | Pass |
| UT-10 | money › discountPercent | Rounded discount; 0 without a valid compare-at price | 2 | FR-05 | Pass |
| UT-11 | order-state › shipment state machine | Allows the 5 permitted transitions; forbids 7 representative invalid ones, every transition out of a terminal state, and self-transitions | 14 | FR-24 | Pass |
| UT-12 | order-state › shipment state machine | `assertTransition` throws a 409 `INVALID_TRANSITION` AppError | 1 | FR-24 | Pass |
| UT-13 | order-state › deriveOrderStatus | Keeps status with no shipments or while awaiting payment; `CANCELLED`, `COMPLETED` and `PAID` derivations | 5 | FR-43 | Pass |
| UT-14 | pricing › quoteCheckout | One group per vendor; commission on subtotal only; overrides with fallback; 0 % override; free shipping per vendor; rejects invalid quantities and prices; empty quote; total consistency | 9 | FR-10, FR-42 | Pass |
| UT-15 | pricing › shippingFor | Flat fee without threshold; free at or above it; threshold 0 always free | 3 | FR-10 | Pass |
| UT-16 | specs › specsFromForm | Keeps valid values; drops invalid select and number values; ignores empty values and unknown keys; truncates to 200 characters | 5 | FR-20 | Pass |
| UT-17 | specs › template and value parsing | Well-formed field definitions only; stringifies values and drops empty ones; appends units | 3 | FR-05, FR-32 | Pass |
| UT-18 | validators › signUpSchema | Accepts and lower-cases the email; rejects mismatched or short passwords and invalid emails | 4 | FR-01 | Pass |
| UT-19 | validators › productSchema | Naira to kobo; compare-at must exceed the price; rejects zero price, negative or fractional stock, unknown condition | 5 | FR-20, NFR-09 | Pass |
| UT-20 | validators › nigerianPhone | Normalises 5 valid formats; rejects 7 invalid numbers | 12 | FR-09, FR-17 | Pass |
| UT-21 | validators › other form schemas | Address requires a Nigerian state and converts the checkbox; vendor application requires a 10-digit NUBAN | 2 | FR-09, FR-17 | Pass |
| UT-22 | validators › other form schemas | Payout naira-to-kobo; settings cap commission at 50 %; review rating 1–5 and meaningful comment; shipping needs carrier and tracking number | 4 | FR-14, FR-24, FR-26, FR-37 | Pass |
| UT-23 | service-request › service request life cycle | Provider quotes and revises; only the customer accepts, only after a quote; only the provider completes, only when booked; provider declines before booking and cancels after; customer cancels until completed; completed, declined and cancelled are final for every action and party | 6 | FR-54, FR-56, FR-59 | Pass |
| UT-24 | service-request › servicePriceLabel | Fixed price with unit, starting price, and quote on request | 1 | FR-52 | Pass |
| UT-25 | service-request › service validation | Price required unless quoted after assessment (naira to kobo); at least one valid state and a known category; quotes need a price and no past date | 3 | FR-55, FR-56 | Pass |
| | | **Total** | **120** | | **120 passed** |

### 5.6.3 Integration tests

| ID | File | Scenario (test functions) | Tests | Req. | Result |
|---|---|---|---|---|---|
| IT-01 | checkout-payment | Places a split order; a confirmed payment fulfils every shipment | 1 | FR-10, FR-40 – FR-42 | Pass |
| IT-02 | checkout-payment | Free-shipping threshold per vendor shipment | 1 | FR-10 | Pass |
| IT-03 | checkout-payment | Rejects an empty cart, someone else's address, or more than the stock; caps quantities; blocks buying one's own or unavailable products | 3 | FR-07, FR-10, FR-46 | Pass |
| IT-04 | checkout-payment | Second confirmation returns `already_paid` and writes nothing; five concurrent confirmations fulfil exactly once | 2 | FR-40, NFR-11 | Pass |
| IT-05 | checkout-payment | Rejects a transaction id of a different reference, and an unknown reference | 2 | FR-40 | Pass |
| IT-06 | checkout-payment | A failed payment marks `PAYMENT_FAILED`; a retry can still succeed | 1 | FR-11 | Pass |
| IT-07 | checkout-payment | Refuses to start payment for a paid order or another customer's order; re-checks stock before a retry | 2 | FR-11, FR-39, FR-46 | Pass |
| IT-08 | checkout-payment | Flags a refund when money arrives for an order the customer already cancelled | 1 | FR-33, FR-40 | Pass |
| IT-09 | checkout-payment | Only the owner can cancel an unpaid order | 1 | FR-11, FR-46 | Pass |
| IT-10 | payment-integrity | Fails the payment when the provider reports less than the total or another currency | 2 | FR-40, NFR-05 | Pass |
| IT-11 | payment-integrity | Accepts an overpayment | 1 | FR-40 | Pass |
| IT-12 | payment-integrity | Leaves the order untouched while the provider reports pending | 1 | FR-40 | Pass |
| IT-13 | payment-integrity | Second successful attempt flagged to admins, not fulfilled twice; a late failure does not un-pay the order | 2 | FR-40 | Pass |
| IT-14 | payment-integrity | **Race:** the customer cancels while the payment is being confirmed; the late cancellation is refused, so a paid order is never cancelled without a refund | 1 | FR-11, FR-40, NFR-11 | Pass |
| IT-15 | payment-integrity | Last unit bought concurrently (one ships, one cancelled for refund); all-or-nothing reservation; only the shipment that ran out is cancelled | 3 | FR-41, NFR-11 | Pass |
| IT-16 | payment-routes | Webhook rejects wrong or missing `verif-hash` (401); 400 for malformed JSON | 2 | FR-40, NFR-05 | Pass |
| IT-17 | payment-routes | Signed `charge.completed` pays the order and a replay is a no-op; the webhook body is not trusted | 2 | FR-40 | Pass |
| IT-18 | payment-routes | Unknown references and unrelated events acknowledged; `transfer.completed` finalises a processing payout | 2 | FR-40, FR-44, NFR-19 | Pass |
| IT-19 | payment-routes | Callback verifies and redirects; cancelled checkout; missing or unknown `tx_ref` → `status=error`; query-string status not trusted | 4 | FR-11, FR-40 | Pass |
| IT-20 | fulfilment | Ship → confirm delivery → available with 0-day hold; pending with 3-day hold; order `COMPLETED` when all delivered | 3 | FR-13, FR-24, FR-25, FR-42, FR-43 | Pass |
| IT-21 | fulfilment | State machine enforced; unpaid shipment cannot be shipped | 2 | FR-24 | Pass |
| IT-22 | fulfilment | Vendor A cannot act on vendor B's shipment; a customer cannot confirm another customer's delivery; admin can act on any; unknown shipment NotFound | 4 | FR-33, FR-46 | Pass |
| IT-23 | fulfilment | Cancellation after payment restores stock, reverses earnings, flags refund; all cancelled → `CANCELLED`; delivered + cancelled → `COMPLETED`; unpaid cancellation touches neither stock nor ledger | 4 | FR-24, FR-33, FR-43 | Pass |
| IT-24 | payouts | Below minimum and above available refused (held funds excluded); suspended store cannot request | 3 | FR-26 | Pass |
| IT-25 | payouts | Valid request snapshots bank details, writes `PAYOUT_DEBIT`, reduces available | 1 | FR-25, FR-26 | Pass |
| IT-26 | payouts | Two concurrent full-balance requests: one succeeds; five concurrent partial requests never overdraw | 2 | FR-26, NFR-11 | Pass |
| IT-27 | payouts | Reject returns funds; manual approval `PAID`; simulated transfer `PAID`; failed transfer `FAILED` with funds returned; failed initiation releases for retry; pending transfer completed by webhook idempotently; two admins approving: one wins | 7 | FR-34, FR-44, NFR-11 | Pass |
| IT-28 | payouts | Sale → delivery → withdrawal after the hold period | 1 | FR-25, FR-26, FR-34 | Pass |
| IT-29 | reviews | No review before delivery; one review per item and rating updates; hidden reviews excluded; no reviewing others' orders; only the product's vendor replies | 5 | FR-14, FR-27, FR-36 | Pass |
| IT-30 | vendor-onboarding | Application resolves the bank account and creates `PENDING`; rejects duplicates, admins and unknown banks; unique slug | 3 | FR-17 | Pass |
| IT-31 | vendor-onboarding | Approval upgrades the role; rejection only from `PENDING` with reason; re-application resets to `PENDING`; suspension hides products and re-approval restores them; unknown vendor NotFound | 5 | FR-18, FR-30 | Pass |
| IT-32 | hardening | Refuses to confirm a simulated payment once the simulator is switched off | 1 | FR-47, NFR-05 | Pass |
| IT-33 | hardening | Rejects an order whose total exceeds the single-amount limit | 1 | FR-10, NFR-09 | Pass |
| IT-34 | hardening | Rejects a payout request above the single-amount limit | 1 | FR-26, NFR-09 | Pass |
| IT-35 | hardening | Banning a vendor's owner suspends the store and hides its products | 1 | FR-35 | Pass |
| IT-36 | hardening | Only submissions and rejections can be approved; only submissions and live products rejected | 1 | FR-31 | Pass |
| IT-37 | hardening | Payment-provider errors are hidden from customers but recorded on the payment; the order stays unpaid | 1 | FR-10, NFR-03 | Pass |
| IT-38 | services | Request → question → quote (posted to the thread) → accept → complete → review, with the provider and customer notified; `jobsCompleted`, `ratingAvg` and `ratingCount` updated | 1 | FR-53, FR-54, FR-56, FR-57 | Pass |
| IT-39 | services | Steps out of order refused (accept before quote, complete before booking, review before completion); another provider or customer cannot quote, accept, read or message (Forbidden or not found); a declined request is closed for messages | 1 | FR-57, FR-59, FR-46 | Pass |
| IT-40 | services | Refuses requests outside the provider's states, a second open request and requests for one's own service; a new request is allowed after the previous one is cancelled | 2 | FR-53 | Pass |
| IT-41 | services | Paused, suspended (audited, not resumable by the provider) and unapproved providers' services are hidden and cannot be requested; directory filters by category, state and search text | 2 | FR-52, FR-55, FR-58 | Pass |
| | | **Total** | **86** | | **86 passed** |

### 5.6.4 End-to-end tests

| ID | Spec | Test | Req. | Result |
|---|---|---|---|---|
| E2E-01 | access-control | Anonymous users are redirected to sign in for `/admin`, `/vendor`, `/account/orders` and `/cart` | FR-46 | Pass |
| E2E-02 | access-control | Customers cannot open the Vendor Center or admin console ("Access denied") | FR-46 | Pass |
| E2E-03 | access-control | Vendors cannot open the admin console | FR-46 | Pass |
| E2E-04 | access-control | A pending applicant sees "Application under review" on `/sell` | FR-18 | Pass |
| E2E-05 | admin | Admin approves a pending vendor application; the vendor can open the Vendor Center | FR-18, FR-30 | Pass |
| E2E-06 | admin | Admin approves a product awaiting review and it appears in search | FR-02, FR-31 | Pass |
| E2E-07 | admin | Admin pays a requested payout ("Pay via Flutterwave" → "Send transfer") | FR-34 | Pass |
| E2E-08 | admin | Admin dashboard shows platform KPIs | FR-29 | Pass |
| E2E-09 | customer-purchase | Anonymous visitors are asked to sign in before adding to the cart | FR-07, FR-46 | Pass |
| E2E-10 | customer-purchase | Multi-vendor checkout with simulated payment; order shows two shipments with "Payment confirmed"; cart emptied | FR-07, FR-10 – FR-12, FR-39, FR-40, FR-47 | Pass |
| E2E-11 | customer-purchase | A failed payment can be retried and succeeds | FR-11, FR-47 | Pass |
| E2E-12 | vendor-fulfilment | Vendor ships (courier, tracking number) and marks the order delivered | FR-19, FR-23, FR-24 | Pass |
| E2E-13 | vendor-fulfilment | Vendor lists a product with specifications and an uploaded image; submitted for review | FR-20, FR-21, FR-48 | Pass |
| E2E-14 | vendor-fulfilment | Vendor updates stock from the inventory page | FR-22 | Pass |
| E2E-15 | tables-theme | Admin sorts orders by total (ascending, then descending; `aria-sort` set; rows verified in order), live-searches users and filters by role through the URL | FR-49 | Pass |
| E2E-16 | tables-theme | Vendor CSV export follows the current sort (prices verified descending, correct headers and attachment filename); a vendor gets 403 on an admin export and an anonymous request gets 401 | FR-50, NFR-22 | Pass |
| E2E-17 | tables-theme | Light theme by default even when the device prefers dark; a "Dark" choice applies immediately and persists after reload; "System" follows the device | FR-51 | Pass |
| E2E-18 | services | A guest opens Services from the header, filters by category and state, opens a service and is offered "Sign in to request" | FR-52 | Pass |
| E2E-19 | services | A customer in Kano sends a request; redirected to the request page with "Request sent to SunHarvest Solar Installers" and the phone number hidden | FR-53 | Pass |
| E2E-20 | services | The engineer opens the new request from the inbox, asks a question in the thread and sends a quote | FR-56, FR-57 | Pass |
| E2E-21 | services | The customer replies, accepts the quote, and the engineer's phone number is shown | FR-54, FR-57 | Pass |
| E2E-22 | services | The engineer marks the job completed; the customer posts a 4-star review | FR-54, FR-56 | Pass |
| E2E-23 | services | An engineer publishes a fixed-price service; it appears in My services and in the public directory | FR-55 | Pass |
| | | **Total: 23 passed, 0 failed** | | |

### 5.6.5 Fresh-install launch journey

`scripts/e2e-fresh-install.sh` reproduces a first Vercel deployment: it creates an empty database, runs the exact Vercel build (`prisma migrate deploy` → `prisma/bootstrap.ts` with `ADMIN_EMAIL`/`ADMIN_PASSWORD` → `next build`), starts the production server and runs `tests/e2e/fresh-install.spec.ts` in order, with new users created through the UI.

| ID | Step | Req. | Result |
|---|---|---|---|
| FI-01 | `/api/health` reports the database reachable, 52 categories and an empty catalogue; the home page renders | NFR (deployment) | Pass |
| FI-02 | The bootstrapped administrator signs in and saves platform settings | FR-29, FR-37 | Pass |
| FI-03 | A stranger signs up, applies to sell (bank account verified) and sees "Application under review" | FR-17, FR-18 | Pass |
| FI-04 | The administrator approves the store; the new vendor lists a product with a photo; the administrator approves the product | FR-20, FR-21, FR-30, FR-31, FR-48 | Pass |
| FI-05 | A new customer finds the product, the uploaded photo is served by the production server, signs up, adds an address and pays | FR-03, FR-07, FR-09 – FR-11, FR-48 | Pass |
| FI-06 | A forged webhook is rejected (401); a correctly signed replay returns `already_paid` | FR-47, NFR-02 | Pass |
| FI-07 | The vendor ships; the customer confirms delivery and leaves a five-star review | FR-14, FR-15, FR-23, FR-24 | Pass |
| FI-08 | The vendor requests a payout and the administrator pays it | FR-26, FR-34 | Pass |
| FI-09 | Order confirmation, shipping, store approval and payout emails arrive in the mailbox (Mailpit) | FR-40 | Pass |

### 5.6.6 Site-wide sweep and negative checks

A crawler signed in as a visitor, a customer, two vendors and the administrator and followed every internal link (up to three pages per URL pattern) on the production build, at 1366 px and 390 px. For each page it checked the HTTP status, error screens, browser console errors, horizontal scrolling on phones, and that every visible form control has an accessible label. Final result: **247 pages, 0 failures, 0 overflow, 0 labelling issues**.

With real payments enabled and an invalid Flutterwave key, a checkout attempt reached Flutterwave's API, was rejected, left the order unpaid with the attempt recorded as `FAILED`, and showed the customer "Payments are temporarily unavailable…" (IT-37); the simulator page returned "not found" and a forged success callback did not mark the order paid.

### 5.6.7 Defects found and fixed

| ID | Found by | Severity | Defect | Resolution | Verified by |
|---|---|---|---|---|---|
| D-01 | Integration test IT-14 | Critical | **Race between a customer cancelling an unpaid order and the payment being confirmed.** `cancelUnpaidOrder` read the order status and then cancelled every shipment unconditionally; if the webhook or redirect confirmed the payment in between, a paid order (stock reserved, earnings posted) could be cancelled without a refund. | Each shipment is cancelled with a conditional update (`WHERE status IN ('AWAITING_PAYMENT','CANCELLED')`); if one is already `PROCESSING` the cancellation is refused: "This order has just been paid and can no longer be cancelled here". | IT-14 |
| D-02 | Design review | High | Payments created in simulation mode could still be confirmed with a forged simulator transaction id after switching to real payments. | `gatewayFor("simulated")` throws unless `PAYMENTS_SIMULATED=true`. | IT-32, TC-68 |
| D-03 | Design review | High | Amounts above ₦21,474,836.47 overflow the 32-bit money columns (for example 10 × ₦2.5M), causing a database error at checkout. | Single-amount limit `MAX_AMOUNT_KOBO` (₦20,000,000) on naira inputs, order totals and payouts; aggregates use `BIGINT`. | IT-33, IT-34, TC-70 |
| D-04 | Design review | Medium | Banning a vendor's owner left the store `APPROVED`, so its products stayed purchasable. | A ban suspends the owner's approved store with the reason recorded. | IT-35, TC-52 |
| D-05 | Design review | Medium | Moderation accepted any current state, so a stale request could publish a draft or archived product. | Approval only from `PENDING_REVIEW`/`REJECTED`; rejection only from `PENDING_REVIEW`/`ACTIVE`. | IT-36, TC-45 |
| D-06 | Design review | Low | Home-page stock and best-seller figures were not refreshed after payments. | Payment confirmation calls `revalidateTag("products", "max")`. | Manual |
| D-07 | Code review | Low | An email address typed with surrounding spaces failed validation. | Email fields are trimmed and lower-cased before validation. | TC-01 |
| D-08 | Fresh-install journey (FI-05) | High | With the local storage driver on a production server, uploaded photos returned 404: Next.js only serves files that were in `public/` at build time. | Local uploads are stored outside `public/` (`UPLOAD_DIR`, default `uploads/`) and served by `GET /media/<folder>/<file>` with strict file-name validation and immutable caching. | FI-05 |
| D-09 | Fresh-install journey (FI-05) | Medium | Address-form labels pointed to non-existent ids, so clicking a label did not focus its field and screen readers could not announce the field names. | `FormField` accepts the control's id (`htmlFor`); the address form passes it. | FI-05, sweep |
| D-10 | Site-wide sweep | Medium | On phones, the customer account pages (176 px) and admin dashboard/vendor pages scrolled sideways because grid columns grew to fit their content. | Responsive grids use a shrinkable single column on phones (`grid-cols-1`, `min-w-0`) across 26 files. | Sweep (0 overflow) |
| D-11 | Negative payment check | Medium | A payment-provider configuration error ("Invalid authorization key") was shown to the customer. | Provider errors are logged for the operator and stored on the payment; the customer sees a friendly message. | IT-37 |
| D-12 | Site-wide sweep | Low | The catalogue's minimum and maximum price inputs had no accessible name. | Added `aria-label`s. | Sweep |

---

## 5.7 User-Acceptance Sign-off

| Role | Name | Date | Signature / remarks |
|---|---|---|---|
| Tester | | | |
| Project supervisor | | | |
