# 1. Requirements Specification

**Project:** Design and Implementation of an Integrated Web-Based E-Commerce Marketplace and Vendor Management System
**System name:** Agatesedge, a multi-vendor electronics marketplace for Nigeria

This document states the problem Agatesedge addresses, the aim and objectives of the project, its scope and limitations, the actors that interact with it, and the functional and non-functional requirements that the implementation satisfies. Every requirement is traced to the module that implements it (Section 1.9), and every functional requirement has at least one acceptance test case in [05-testing.md](05-testing.md).

---

## 1.1 Background

Consumer electronics (mobile phones, laptops, power equipment such as inverters and batteries, audio devices and electronic components) form one of the largest and fastest-moving retail categories in Nigeria. A large share of this trade still runs through dense physical clusters of independent traders, the best known being **Computer Village** in Ikeja, Lagos, which is widely described as one of the largest ICT markets in West Africa. Similar clusters exist in Abuja, Enugu, Onitsha, Ibadan and Port Harcourt. Traders in these markets are increasingly selling online, but mostly through informal channels such as WhatsApp catalogues, Instagram pages and classified-advertisement sites, none of which provides an integrated order, payment, inventory or settlement process.

General-purpose e-commerce platforms exist, but a small trader who wants to sell online, and a customer who wants to buy from several such traders, both face practical difficulties. Those difficulties are set out below.

## 1.2 Problem Statement

The informal and semi-formal electronics retail sector in Nigeria exhibits the following problems, which together motivate the system:

1. **Fragmentation of supply.** Products are spread across many independent sellers. A customer who needs, for example, a laptop, a power bank and an Arduino starter kit must locate, negotiate with and pay several sellers separately, with no single view of price, availability or delivery status.
2. **Product authenticity and trust.** Counterfeit, refurbished-sold-as-new and substandard electronics (fake chargers, cloned phones, mislabelled batteries) are a widely reported concern. Customers cannot easily verify the identity, track record or accountability of an online seller, and product listings rarely state technical specifications in a consistent, comparable form.
3. **Payment trust.** Many Nigerian online shoppers prefer pay-on-delivery because they fear paying a seller who then fails to deliver. Conversely, sellers bear the cost of failed or refused deliveries. There is no neutral party that holds the buyer's payment until the goods are delivered.
4. **Vendor management burden.** Small electronics vendors typically keep inventory, sales and earnings records manually (notebooks, spreadsheets, chat histories). They have no dashboard for stock levels, no structured order queue, and no reliable statement of what they are owed after fees.
5. **Settlement and reconciliation.** Where a platform does collect payment on a vendor's behalf, the vendor needs a transparent account of commission deductions, cancellations, refunds and withdrawals, and the platform operator needs controls that prevent double withdrawals and errors in money arithmetic.
6. **Governance.** A marketplace operator needs tools to vet sellers before they trade, moderate listings, intervene in problem orders, and keep an auditable record of administrative actions.

The project therefore addresses the question: *how can a single web-based system integrate a multi-vendor storefront for customers with a vendor management back office and an administrative governance console, while handling payment collection, order splitting, vendor settlement and payouts correctly and securely?*

## 1.3 Aim and Objectives

**Aim.** To design and implement an integrated web-based e-commerce marketplace and vendor management system (Agatesedge) through which verified electronics vendors sell to customers across Nigeria, with secure online payment, per-vendor order fulfilment, and transparent vendor earnings and payouts.

**Objectives.** The specific objectives are to:

1. Analyse the requirements of the three principal user groups (customers, vendors and administrators) and of the external payment provider, and specify them as numbered functional and non-functional requirements.
2. Design a layered system architecture and a normalised relational database that model a multi-vendor marketplace, including order splitting, a vendor wallet ledger and an auditable administration trail.
3. Implement a customer storefront with category browsing, keyword search, faceted filtering, product specification tables, a cart, a wishlist and a single multi-vendor checkout.
4. Integrate an online payment gateway (Flutterwave, test mode) with server-side verification, webhook handling and idempotent payment confirmation.
5. Implement a vendor back office for onboarding (with bank-account verification), product and inventory management, order fulfilment, earnings tracking and payout requests, and a services module through which approved engineers and technicians list installation and repair work and handle customers' requests from quote to completion.
6. Implement an administrative console for vendor approval, product moderation, catalogue structure, order intervention, payout processing, user management, platform settings and audit logging.
7. Enforce security controls: authentication, role-based access control, input validation, payment integrity, concurrency safety and exact monetary arithmetic.
8. Test the system at unit, integration, end-to-end and user-acceptance levels, and document its design, deployment and use.

## 1.4 Scope

### 1.4.1 In scope

| Area | Included functionality |
|---|---|
| Storefront | Two-level category tree, home page rails (featured, deals, best sellers, new arrivals), keyword search, filters (category, brand, price range, condition, minimum rating, in-stock), sorting, pagination, product detail with images and specification table, vendor storefront pages, reviews and rating distribution |
| Customer account | Registration and sign-in, profile, address book (Nigerian states and phone formats), cart, wishlist, order history, per-shipment tracking timeline, delivery confirmation, reviews of delivered items, in-app notifications and transactional email |
| Checkout and payment | Single checkout across many vendors; automatic split into one shipment per vendor; flat per-shipment shipping fee with optional free-shipping threshold; Flutterwave Standard (hosted) checkout supporting card, bank transfer and USSD; retry and cancellation of unpaid orders; offline payment simulator for demonstrations |
| Vendor back office | Application with bank-account name resolution, approval workflow, dashboard KPIs and charts, product management with category-specific specification fields and up to six images, draft and review workflow, inventory with low-stock alerts, order queue, shipping with carrier and tracking number, cancellation, earnings ledger with hold period, payout requests, review replies, store and bank settings |
| Services | Directory of installation, repair and maintenance services in eight categories (for example electrical installation, solar and inverters, CCTV, networking, generators, air-conditioning) with category, state and keyword filters; service pages with price, duration, states covered, provider profile and reviews; customer requests with job details and preferred date; quotes and revised quotes; a message thread per request; acceptance (which reveals the provider's phone number), completion, cancellation and decline with reasons; reviews of completed jobs; provider service management (create, edit, pause, delete) and request inbox; administrator suspension of services and oversight of requests |
| Administration | Dashboard KPIs and charts, vendor approval, rejection, suspension and commission overrides, product moderation and featuring, category and brand management with specification templates, order oversight and cancellation, refund recording, payment re-verification, payout approval (Flutterwave Transfer or manual) and rejection, user role and ban management, review moderation, platform settings, audit log |
| Interface | Light, dark and system themes; consistent typography; subtle motion that respects reduced-motion settings; searchable, filterable, sortable and paginated data tables with CSV export in the Vendor Center and administration console |
| Platform services | Role-based access control, vendor wallet ledger, notification service, audit service, pluggable image storage (local disk or Cloudinary), SMTP email |

### 1.4.2 Out of scope (future work)

The following were deliberately excluded to keep the project within the time available. Each is a natural extension of the current design:

- Product variants (for example, one listing with several colours or storage sizes); each variant is currently a separate product.
- Discount coupons and promotional campaigns (only a compare-at price is supported).
- Live shipping-rate quotation from logistics providers; shipping is a configurable flat fee per vendor shipment.
- Buyer-to-seller messaging about product orders, and a formal dispute or return workflow. (Service requests have their own message thread, FR-57.)
- Online payment, commission and escrow for services. Service prices are agreed in the provider's quote and paid to the provider directly; the platform takes no commission on services and posts nothing to the vendor ledger for them.
- Scheduling calendars and provider-uploaded photos for services; a service page shows the photo of its category.
- Automated refunds through the payment gateway API; refunds are executed in the Flutterwave dashboard and recorded in Agatesedge by an administrator.
- Native mobile applications (the web interface is responsive and works on mobile browsers).
- Multi-currency pricing; all prices are in Nigerian Naira (NGN).
- Migrating the money columns from 32-bit `INTEGER` to `BIGINT`, which would lift the ₦20,000,000 single-amount limit described below.
- Re-review of material changes (name, images, specifications) to products that are already live; edits to live products currently publish immediately (see §1.4.3).

### 1.4.3 Limitations and assumptions

- **Payment provider mode.** The system is integrated with Flutterwave in *test mode*. No real money moves during evaluation. Flutterwave Transfers (used for payouts) may be unavailable on a test account, so a manual "mark as paid" path is provided.
- **Monetary range.** Amounts are stored as 32-bit PostgreSQL `INTEGER` values in kobo, whose maximum is ₦21,474,836.47. To stay safely below it, the system enforces a single-amount limit of **₦20,000,000** (`MAX_AMOUNT_KOBO` in `src/lib/money.ts`): every naira value typed into a form (prices, settings, payout amounts) is validated against it, checkout refuses an order whose total exceeds it, and payout requests above it are refused. Totals across many rows (dashboard and analytics sums) are computed as `BIGINT` in SQL and are therefore not limited. The limit is adequate for consumer-electronics baskets; migrating the money columns to `BIGINT` is listed as future work.
- **Search.** Keyword search uses case-insensitive substring matching (`ILIKE`) over product name, short description, brand and category, combined across up to six terms. It does not use PostgreSQL full-text ranking or typo tolerance.
- **Category depth.** The category tree is limited to two levels (top-level category and sub-category), which matches the electronics catalogue modelled.
- **Email verification** is not enforced at sign-up; accounts are usable immediately after registration.
- **Delivery** is performed by third-party carriers outside the system; vendors enter the carrier name and tracking number manually.
- **Cached catalogue data.** The category tree is cached for hours and the home-page rails for minutes. Whenever a payment is confirmed, the product cache is marked stale (stale-while-revalidate), so the first visit afterwards may still show the previous stock or best-seller figures while the cache refreshes in the background. Product detail pages, the cart and checkout always read live data.
- **Edits to live products.** As a deliberate design decision, a vendor's edits to an `ACTIVE` product are published immediately without a new administrator review, so that routine price and stock corrections are not delayed. Administrators can still take a listing down at any time (FR-31). Re-review of material changes is future work.
- **Services are published without review.** A service goes live as soon as an approved vendor saves it, because the vendor has already been vetted. Administrators can suspend any service (FR-58). The service categories are fixed in code (`src/lib/service-categories.ts`) rather than managed in the administration console.
- **Service payment is off-platform.** The platform records the agreed quote but does not take payment for services, so it cannot guarantee that a provider is paid or refund a customer; the message thread and reviews are the accountability mechanism.

## 1.5 Stakeholders and Actors

| Actor / stakeholder | Type | Description and goals |
|---|---|---|
| Guest | Primary human actor | An anonymous visitor. Browses and searches the catalogue and views products and vendor stores. Must register or sign in to buy. |
| Customer | Primary human actor (role `customer`) | A registered buyer. Manages a cart, wishlist and addresses, places multi-vendor orders, pays online, tracks shipments, confirms delivery and reviews purchased items. Also requests services from engineers, accepts quotes and reviews completed jobs. Every newly registered user starts with this role. |
| Vendor applicant | Primary human actor | A signed-in customer who has submitted a store application that is pending or was rejected. Can view the application status and re-apply after rejection. |
| Vendor | Primary human actor (role `vendor`) | A seller with an `APPROVED` store. Manages products, inventory, orders, earnings and payouts. Wants low operational overhead and a transparent statement of earnings. |
| Service provider (engineer) | Primary human actor (role `vendor`) | An approved vendor (an individual engineer, technician or firm) who lists installation, repair or maintenance services. Replies to customers' requests with quotes and messages, and marks jobs as completed. A store can offer products, services or both. |
| Administrator | Primary human actor (role `admin`) | The marketplace operator. Vets vendors, moderates listings and reviews, maintains the catalogue structure, intervenes in orders, processes payouts, manages users and configures commission, shipping and hold-period settings. |
| Flutterwave | External system actor | Payment service provider. Hosts the checkout page, reports transaction outcomes via redirect and webhook, verifies transactions, lists Nigerian banks, resolves account names and executes transfers for payouts. |
| SMTP mail server | External system | Delivers transactional emails (Mailpit locally; any SMTP relay in production). |
| Object storage (Vercel Blob or Cloudinary) | External system | Stores product and store images in production deployments. |
| Logistics carriers | External stakeholder (not integrated) | Deliver shipments. Represented in the system only by the carrier name and tracking number recorded by the vendor. |
| Project supervisor / examiner | Indirect stakeholder | Evaluates the correctness, security and documentation of the system. |

## 1.6 Functional Requirements

Requirements use "shall" for mandatory behaviour. Identifiers are stable and are referenced by the test cases in [05-testing.md](05-testing.md).

### 1.6.1 Customer (including guest)

| ID | Requirement |
|---|---|
| FR-01 | The system shall allow a visitor to register with full name, email address and password (minimum 8 characters, confirmed), to sign in with email and password, and to sign out. A newly registered user shall have the role `customer`. After sign-in, the user shall be taken to the page they requested or to the home page of their role. |
| FR-02 | The system shall display the active category tree (top-level categories with their sub-categories) and home-page product rails for featured products, discounted products (deals), best sellers and new arrivals. Only `ACTIVE` products of `APPROVED` vendors shall ever be shown to shoppers. |
| FR-03 | The system shall provide keyword search over product name, short description, brand name and category name, matching every entered term (up to six terms) case-insensitively. |
| FR-04 | The system shall allow catalogue results to be filtered by category (including its sub-categories), brand, minimum and maximum price, condition (new, refurbished, used), minimum average rating and in-stock availability; sorted by best match, best selling, newest, price ascending, price descending or top rated; and paginated (24 per page by default, at most 48). Filters shall be encoded in the URL so that result pages can be bookmarked and shared. |
| FR-05 | The system shall display a product detail page with an image gallery, price, compare-at price and discount percentage, stock availability, condition, warranty, a specification table derived from the product's category template, the vendor's store name and location, approved (non-hidden) reviews with a rating distribution, and related products from the same category. |
| FR-06 | The system shall display a public storefront page for each approved vendor, with store description, location, number of live products, average rating across the store's products, and the store's products with the same filters and sorting as the catalogue. |
| FR-07 | The system shall allow a signed-in user to add a purchasable product to a cart, change item quantities and remove items. The quantity per item shall be capped at 10 and at the available stock. A vendor shall not be able to add their own product. The cart shall flag items that have become unavailable, out of stock or short of stock, and checkout shall be blocked until such issues are resolved. |
| FR-08 | The system shall allow a signed-in user to add products to and remove products from a wishlist and to view the wishlist (showing only products that are still publicly visible). |
| FR-09 | The system shall allow a signed-in user to create, edit and delete delivery addresses, validating a Nigerian phone number and one of the 36 states or the FCT, and to mark one address as default. The first address shall automatically become the default. |
| FR-10 | The system shall allow a customer to check out the whole cart in one transaction by selecting a delivery address and optionally adding order notes. The system shall split the order into one shipment per vendor, compute each shipment's subtotal, shipping fee and the platform's commission, and present the per-vendor breakdown and grand total before payment. The delivery address shall be copied into the order at checkout time. An order whose total exceeds the single-amount limit (₦20,000,000) shall be refused. |
| FR-11 | The system shall redirect the customer to the payment provider's hosted checkout to pay the order total by card, bank transfer or USSD. The customer shall be able to retry payment for an order whose payment failed, and to cancel an order that has not been paid. |
| FR-12 | The system shall show the customer a paginated order history and, for each order, every vendor shipment with its status, items, carrier, tracking number and a time-stamped status timeline. |
| FR-13 | The system shall allow the customer to confirm delivery of a shipment that is in the `SHIPPED` state. |
| FR-14 | The system shall allow the customer to review an item (rating from 1 to 5, optional title, comment of 10 to 2,000 characters) only after the shipment containing it has been delivered, and only once per purchased order item. The product's average rating and review count shall be updated accordingly. |
| FR-15 | The system shall notify users in-app (notification bell with unread count, a notifications page, mark one or all as read) and by email of relevant events such as payment received, shipment shipped, shipment cancelled, store approval decisions, payouts sent, and service requests, quotes, messages and completed jobs. |
| FR-16 | The system shall allow a signed-in user to update their display name. |

### 1.6.2 Vendor

| ID | Requirement |
|---|---|
| FR-17 | The system shall allow a signed-in, non-administrator user to apply to become a vendor by providing store name, description, business phone, business email, business address, city, state, optional CAC registration number, bank and 10-digit NUBAN account number. The system shall resolve the account holder's name through the payment provider and store the verified name; an unverifiable account shall be rejected. The application shall be created in the `PENDING` state and administrators shall be notified. |
| FR-18 | The system shall show an applicant the status of their application (pending, rejected with reason, suspended with reason) and shall allow a rejected applicant to correct and resubmit the application. |
| FR-19 | The system shall provide an approved vendor with a dashboard showing gross sales, number of paid shipments, average order value, net earnings, available and on-hold balances, average rating, number of live products, shipments waiting to be shipped, low-stock product count, a 30-day sales chart, the top five products by revenue and the five most recent orders. |
| FR-20 | The system shall allow a vendor to create and edit products with name, category, optional brand, short and full description, price, optional compare-at price (which must exceed the price), stock quantity, low-stock threshold, optional SKU (unique within the vendor's store), condition, warranty in months, specification values for the fields defined by the selected category's template, and between one and six images (JPEG, PNG, WebP or GIF, at most 4 MB each). |
| FR-21 | The system shall allow a vendor to save a product as a draft or submit it for review. A submitted product shall become `PENDING_REVIEW` (or `ACTIVE` directly when automatic approval is enabled). Edits to an `ACTIVE` product shall keep it live without a new review (a deliberate design decision, see §1.4.3); draft, rejected and archived products shall be re-submitted for review. A vendor shall be able to archive a product, and to delete a product only if it has never been ordered. |
| FR-22 | The system shall provide an inventory view in which a vendor can update stock quantities quickly and filter products whose stock is at or below their low-stock threshold. |
| FR-23 | The system shall provide a vendor order queue listing the vendor's paid shipments, filterable by status and searchable by order number, with status counts, and a shipment detail page showing items, customer name, delivery address, contact details, order notes, timeline and related ledger entries. |
| FR-24 | The system shall allow a vendor to mark a `PROCESSING` shipment as `SHIPPED` (recording carrier and tracking number), to mark a `SHIPPED` shipment as `DELIVERED`, and to cancel a shipment that has not yet shipped (with a reason). Cancelling a paid shipment shall restore stock, reverse the vendor's earnings for it and flag it for refund. Invalid status changes shall be refused. |
| FR-25 | The system shall maintain a ledger of the vendor's earnings and show the vendor's entries, available balance (withdrawable), on-hold balance, lifetime net earnings, amount paid out and amount in pending payouts. Earnings from a shipment shall become available only after the shipment is delivered and a configurable hold period has elapsed. |
| FR-26 | The system shall allow a vendor to request a payout of an amount not below the platform minimum and not above the available balance (nor above the ₦20,000,000 single-amount limit), to the vendor's verified bank account, and to view the history and status of their payout requests. |
| FR-27 | The system shall allow a vendor to view reviews of their products and to post or edit a public reply to each review. |
| FR-28 | The system shall allow a vendor to update store details (name, description, logo, phone, business email, address, city, state, and optionally years of experience and qualifications, which are shown on service providers' profiles) and to change the payout bank account, which shall be re-verified through the payment provider. |

### 1.6.3 Administrator

| ID | Requirement |
|---|---|
| FR-29 | The system shall provide an administrator dashboard with gross merchandise value, number of paid orders, commission earned, number of customers, active and pending vendors, products awaiting review, pending payouts (count and amount), shipments requiring refunds, a 30-day revenue and commission chart, the top five vendors by revenue and revenue by top-level category. |
| FR-30 | The system shall allow an administrator to list, filter (by status) and search vendors, view an application, approve it (which also grants the user the `vendor` role), reject it with a reason, suspend an approved vendor with a reason (hiding all their products), reinstate a suspended vendor, and set or clear a vendor-specific commission rate. |
| FR-31 | The system shall allow an administrator to list, filter and search all products and view a product's full details; to approve a product that is awaiting review (or was previously rejected); to reject, with a reason, a product that is awaiting review; to take down a live product by rejecting it with a reason; and to feature or un-feature live products on the home page. Approval and rejection shall be refused for products in any other state. |
| FR-32 | The system shall allow an administrator to create, edit and delete categories (name, description, icon, parent, sort order, active flag and a JSON specification template), limited to two levels; to delete a category only if it has no products and no sub-categories; and to create, rename and delete brands. |
| FR-33 | The system shall allow an administrator to list, search and filter all orders (by status and by "refund required"), view an order with its payments, shipments, timelines and ledger entries, cancel a shipment that has not shipped, mark a shipped shipment as delivered, record that a refund has been processed, and re-verify a pending payment with the payment provider. |
| FR-34 | The system shall allow an administrator to list payout requests by status and to approve a request either by initiating a bank transfer through the payment provider or by recording a manual payment, or to reject it with a reason (returning the reserved funds to the vendor's balance). |
| FR-35 | The system shall allow an administrator to list, search and filter users by role, to ban and unban users, and to change a user's role. A ban shall take effect immediately by revoking all of the user's sessions, and shall also suspend the user's store if it is approved (recording the reason); unbanning shall not reinstate the store automatically. An administrator shall not be able to ban or change the role of themselves, administrators shall not be bannable, and the `vendor` role shall only be assignable to users with an approved store. |
| FR-36 | The system shall allow an administrator to hide and restore customer reviews; hidden reviews shall be excluded from product pages and from rating calculations. |
| FR-37 | The system shall allow an administrator to configure the default commission rate (0–50 %), the earnings hold period (0–60 days), the flat shipping fee per vendor shipment, an optional free-shipping threshold, the minimum payout amount and whether vendor products are approved automatically. Changes shall apply to subsequent checkouts and payouts. |
| FR-38 | The system shall record an audit log entry for every administrative action that changes vendors, products, categories, brands, reviews, users, payouts, refunds or settings, including the actor, action, affected entity and relevant metadata, and shall allow administrators to browse the log filtered by action. |

### 1.6.4 System (payment, settlement and notifications)

| ID | Requirement |
|---|---|
| FR-39 | The system shall, before redirecting the customer to payment, re-check that every ordered product is still active and in stock, create a payment record with a unique transaction reference and the exact order total, and obtain a hosted checkout link from the payment provider. |
| FR-40 | The system shall confirm payments both from the provider's browser redirect and from the provider's `charge.completed` webhook. In both cases it shall ignore the claimed outcome, re-verify the transaction with the provider, check the transaction reference, status, currency and amount, and apply the outcome exactly once even if the confirmation is received several times or concurrently. |
| FR-41 | The system shall reserve stock at the moment a payment is confirmed using a conditional decrement, so that stock can never become negative. If a shipment's items are no longer available, that shipment shall be cancelled automatically and flagged for refund, and administrators shall be notified. |
| FR-42 | On payment confirmation the system shall post, for every confirmed shipment, a sale credit (subtotal plus shipping) and a commission debit (commission rate applied to the product subtotal) to the vendor's ledger, held until delivery. On delivery, the release date shall be set to the delivery time plus the hold period. |
| FR-43 | The system shall derive the overall order status from its shipments: `CANCELLED` when every shipment is cancelled, `COMPLETED` when every shipment is delivered or cancelled, otherwise `PAID` once payment is confirmed. |
| FR-44 | The system shall process the provider's `transfer.completed` webhook for payouts by re-fetching the transfer from the provider and marking the payout `PAID` or `FAILED`; a failed payout shall return the reserved funds to the vendor's balance. Processing shall be idempotent. |
| FR-45 | The system shall create in-app notifications inside the same database transaction as the business event that causes them, and shall send emails asynchronously so that an email failure never causes a business operation to fail. |
| FR-46 | The system shall restrict access by authentication and role: account pages, cart and checkout to signed-in users; the vendor area to users with the `vendor` role whose store is `APPROVED`; the administration area to users with the `admin` role. Every state-changing operation shall re-check authorisation and resource ownership on the server. |
| FR-47 | The system shall provide a payment simulation mode (`PAYMENTS_SIMULATED=true`) with the same interface as the real gateway, so that the complete purchase, fulfilment and payout flows can be demonstrated and tested without network access to the provider. Payments created in simulation mode shall not be confirmable once simulation mode is switched off. |
| FR-48 | The system shall store uploaded images through a storage abstraction that writes to a local uploads directory (served at `/media/…`) in development or on a self-hosted server, to Vercel Blob automatically when a Blob store is connected, or to Cloudinary when configured; images are resized and converted to WebP in the browser before upload. |

### 1.6.5 Interface features (all roles)

| ID | Requirement |
|---|---|
| FR-49 | The system shall provide data tables in the Vendor Center (products, inventory, orders, earnings, payouts, reviews) and the administration console (vendors, products, orders, payouts, users, reviews, audit log) that can be searched as the user types, filtered by the relevant attributes (for example status, role, rating, entry type, visibility or action), sorted by clicking a column header (ascending, descending, default), and paginated with a selectable page size (10, 20, 50 or 100 rows). The complete table state shall be held in the page address so that any view can be bookmarked, shared or reloaded. |
| FR-50 | The system shall allow vendors and administrators to export the currently filtered and sorted view of their tables (vendor products, orders, earnings and payouts; every administration table) as a CSV file (at most 5,000 rows) that opens correctly in spreadsheet software. Vendor exports shall contain only the signed-in vendor's own data; administrator exports shall require the administrator role. |
| FR-51 | The system shall let every user choose a light, dark or system (operating-system) colour theme from the storefront header, the Vendor Center and administration top bars and the authentication pages; the choice shall be remembered on the device, and the light theme shall be used by default. |

### 1.6.6 Services (installation, repair and maintenance)

| ID | Requirement |
|---|---|
| FR-52 | The system shall provide a services directory listing the `ACTIVE` services of `APPROVED` providers, grouped into eight service categories (each with a photo and the number of live services), filterable by category and by the state the provider covers, searchable by keyword over the service title, summary and provider name, and paginated (12 per page). A service page shall show the title, summary and description, the price (fixed, starting price, or quote on request, with an optional unit such as "per point"), the typical duration, the states covered, the provider's profile (location, years of experience, qualifications, jobs completed on the platform, average rating, joining date), approved reviews and other services by the same provider. A provider's store page and the home page shall also list services. |
| FR-53 | The system shall allow a signed-in user to request a service by describing the job (20 to 2,000 characters) and giving an address, city, one of the states the provider covers, a Nigerian phone number and an optional preferred date that is not in the past. The request shall be refused if the state is not covered, if the user owns the service, or if the user already has an open request for the same service. A new request shall receive a unique reference (for example `SR-261123-4KQ7`) and the status `REQUESTED`, and the provider shall be notified in-app and by email. |
| FR-54 | The system shall show a customer their service requests (newest activity first) and, for each, a progress indicator (requested, quoted, booked, completed), the provider's quote (amount, message, proposed date) and the message thread. The customer shall be able to accept a quote, after which the provider's phone number and email address are shown; to cancel the request with a reason at any time before it is completed; and, once the job is completed, to review it once (rating 1 to 5 and a comment of 10 to 1,000 characters), which updates the service's average rating. |
| FR-55 | The system shall allow an approved vendor to create and edit services with a title, one of the eight categories, a short summary, a full description, a pricing type (fixed price, starting price, or quote after assessment) with a price and optional unit where applicable, an optional typical duration and the states covered (at least one). A service shall be visible to customers as soon as it is saved. The vendor shall be able to pause and resume a service, and to delete it only if no customer has requested it. A service suspended by an administrator shall not be resumable by the vendor. |
| FR-56 | The system shall provide the provider with a request inbox, filterable by status (new, quoted, booked, completed, declined, cancelled) with counts and searchable by reference, customer or service, and a request page showing the job description, preferred date, customer name, address, phone and email. The provider shall be able to send a quote (amount, message and optional proposed date) and revise it until the customer accepts; to decline a request with a reason before it is booked; to cancel a booked job with a reason; and to mark a booked job as completed, which increases the service's count of completed jobs. The vendor dashboard shall alert the provider to new requests. |
| FR-57 | The system shall keep one message thread per service request between the customer and the provider. Either party shall be able to post messages while the request is open or completed; the thread of a declined or cancelled request shall be read-only. Each quote shall also be posted to the thread, and every message shall notify the other party in-app and by email. |
| FR-58 | The system shall allow an administrator to list all services with their provider, price, number of requests and completed jobs, filtered by status (live, paused, suspended) and searchable by service or provider; to suspend a service with a reason (hiding it from customers and notifying the provider); and to reinstate a suspended service. Both actions shall be recorded in the audit log. Administrators shall also be able to list every service request, filtered by status. |
| FR-59 | The system shall enforce the service request life cycle (`REQUESTED` → `QUOTED` → `ACCEPTED` → `COMPLETED`, with `DECLINED` by the provider before booking and `CANCELLED` by the customer, or by the provider after booking) through a single transition table, allowing each step only to the party entitled to take it, and shall apply every status change with a conditional update so that concurrent changes to the same request cannot both succeed. Only the customer and the provider of a request shall be able to view it, message on it or change it. |

## 1.7 Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Security | Passwords shall never be stored in plain text; they shall be hashed with a slow, salted algorithm (Better Auth's default scrypt hashing). |
| NFR-02 | Security | Sessions shall be identified by an opaque, signed token in an `httpOnly`, `SameSite=Lax` cookie (and `Secure` over HTTPS), stored server-side with a 7-day expiry that is refreshed at most once per day. |
| NFR-03 | Security | Authorisation shall be enforced on the server for every protected page and every Server Action, including resource-ownership checks in the service layer; client-side hiding of controls shall never be relied upon. |
| NFR-04 | Security | All user input shall be validated on the server against declarative schemas (Zod) before reaching business logic; user-supplied text in emails shall be HTML-escaped; post-login redirects shall only accept same-site relative paths. |
| NFR-05 | Security / integrity | The system shall never trust payment outcomes reported by the browser or webhook payload; every outcome shall be verified with the provider's API, and webhooks shall be authenticated by a constant-time comparison of the `verif-hash` header with a shared secret. |
| NFR-06 | Security | Authentication endpoints shall be rate limited in production (100 requests per 60-second window). |
| NFR-07 | Security | Image uploads shall be restricted to JPEG, PNG, WebP and GIF, at most 4 MB each, stored under random (UUID) file names. |
| NFR-08 | Security / privacy | The system shall not store payment-card data; card entry shall take place only on the provider's hosted page, keeping Agatesedge outside the scope of cardholder-data handling. |
| NFR-09 | Integrity | Monetary amounts shall be stored and computed as integers in kobo, and rates as integer basis points, with a single, explicitly defined rounding rule (half away from zero), to eliminate floating-point errors. Any single amount shall not exceed ₦20,000,000, which keeps every stored value within the 32-bit column range. |
| NFR-10 | Integrity | Every multi-row business operation (checkout confirmation, fulfilment step, cancellation, payout request and decision, vendor decision, moderation) shall execute in a single database transaction so that it either completes fully or has no effect. |
| NFR-11 | Integrity / concurrency | Concurrent operations shall not oversell stock, double-confirm a payment, double-pay a payout, overdraw a vendor balance or apply conflicting status changes. |
| NFR-12 | Auditability | Ledger entries shall be append-only (corrections are new reversing entries), and administrative actions shall be recorded in an audit log. |
| NFR-13 | Performance | Public pages shall send a prerendered static shell immediately and stream data-dependent sections (Partial Prerendering); frequently read, rarely changing data (category tree, home rails) shall be cached with tag-based invalidation; list views shall be paginated; and frequent query paths shall be supported by database indexes. |
| NFR-14 | Performance | Under normal load the storefront should show meaningful content within 2.5 seconds (Largest Contentful Paint) on a typical 4G mobile connection, and Server Actions should complete within 1 second excluding calls to external providers. (Target values for evaluation.) |
| NFR-15 | Usability | The user interface shall be responsive from small mobile screens to desktop, use accessible component primitives (Radix UI via shadcn/ui) with keyboard and screen-reader support, show loading skeletons, empty states, inline field errors and toast confirmations, and format money in Naira (₦) and dates in a readable local form. |
| NFR-16 | Maintainability | The code shall follow a layered architecture with business rules in a service layer and pure, I/O-free domain functions; be written in strict TypeScript; use a typed ORM with versioned migrations; and pass linting and type checking. |
| NFR-17 | Testability | Domain logic shall be unit-testable without a database; services shall be testable against a real PostgreSQL test database; and external providers shall be replaceable by a simulated implementation behind a common interface. |
| NFR-18 | Scalability | Application servers shall be stateless (sessions and state in PostgreSQL), so the application can run on horizontally scaled or serverless infrastructure with managed PostgreSQL and external object storage. |
| NFR-19 | Availability / reliability | Payment confirmation shall not depend on a single channel (redirect and webhook are both accepted); administrators shall be able to re-verify a payment manually; unexpected webhook processing errors shall return HTTP 500 so that the provider retries; and failures of non-critical services (email) shall be isolated from business transactions. |
| NFR-20 | Portability | The development environment (database and mail catcher) shall be reproducible with Docker Compose, and all environment-specific configuration shall be supplied through environment variables. |
| NFR-21 | Usability / accessibility | Both colour themes shall keep text, status badges and charts legible. Motion (page cross-fades, the product-image transition and loading shimmer) shall be short and purposeful, and shall be disabled entirely when the user's operating system requests reduced motion. Typography shall use a consistent type system: IBM Plex Sans for interface text and figures, and IBM Plex Mono for codes and references. |
| NFR-22 | Security | Table sorting shall only accept whitelisted column names, so request parameters cannot inject arbitrary ordering. CSV exports shall be authorised and scoped like the corresponding pages (HTTP 401 when signed out, 403 for the wrong role), limited to 5,000 rows, served without caching, and protected against spreadsheet formula injection by prefixing cells that begin with `=`, `+`, `-`, `@`, tab or carriage return. |

## 1.8 Business Rules

The following rules are implemented in the domain and service layers and recur throughout the design:

| ID | Rule | Default |
|---|---|---|
| BR-01 | One vendor order (shipment) is created per vendor in a checkout. | — |
| BR-02 | Shipping is a flat fee per vendor shipment, waived when the shipment's product subtotal reaches the free-shipping threshold (if set). | ₦2,500 per shipment; no threshold (seed data sets ₦500,000) |
| BR-03 | Platform commission is charged on the product subtotal only; shipping passes through to the vendor. A vendor-specific rate overrides the platform default. | 10 % (1,000 bps) |
| BR-04 | Vendor net = subtotal + shipping − commission. | — |
| BR-05 | Earnings are held until delivery, then for a hold period after delivery. | 3 days |
| BR-06 | A payout must be at least the minimum payout and at most the available balance; the amount is reserved immediately on request. | Minimum ₦5,000 |
| BR-07 | Only `ACTIVE` products of `APPROVED` vendors are visible or purchasable. | — |
| BR-08 | New or re-submitted products require administrator approval unless automatic approval is enabled. | Approval required |
| BR-09 | A customer may review an item only after delivery, once per order item. | — |
| BR-10 | A shipment may only be cancelled before it ships. | — |
| BR-11 | A customer may request a service only in a state the provider covers, and may have only one open request per service. | — |
| BR-12 | The price of a service is agreed in the provider's quote and paid to the provider directly; the platform charges no commission on services. | — |
| BR-13 | A customer may review a service job only after the provider marks it completed, once per request. | — |

## 1.9 Requirements Traceability

The table maps each functional requirement to the modules that implement it. Paths are relative to the project root. "Service" files are in `src/server/services/`, "actions" in `src/server/actions/` and "domain" in `src/server/domain/`.

| Requirement | Primary implementation | Supporting modules |
|---|---|---|
| FR-01 | `src/lib/auth.ts`, actions `auth.ts` (`signUpAction`, `signInAction`, `signOutAction`) | `src/lib/validators/account.ts`, `src/app/(auth)/*`, `src/app/api/auth/[...all]/route.ts` |
| FR-02 | Service `catalog.service.ts` (`getCategoryTree`, `getHomeRails`, `publicProductWhere`) | `src/server/queries/cached.ts`, `src/app/(storefront)/page.tsx` |
| FR-03 | `catalog.service.ts` (`searchProducts`) | `src/components/storefront/search-box.tsx` |
| FR-04 | `catalog.service.ts` (`searchProducts`, `getBrandFacets`, `SORT_OPTIONS`) | `src/components/storefront/catalog-view.tsx`, `src/app/(storefront)/products/page.tsx`, `category/[slug]/page.tsx` |
| FR-05 | `catalog.service.ts` (`getProductBySlug`, `getProductReviews`, `getRelatedProducts`) | Domain `specs.ts` (`parseSpecTemplate`, `formatSpecValue`), `src/lib/money.ts` (`discountPercent`) |
| FR-06 | `catalog.service.ts` (`getStorefront`, `searchProducts` with `vendorId`) | `catalog-view.tsx` |
| FR-07 | `cart.service.ts` | actions `shop.ts` (cart actions) |
| FR-08 | `wishlist.service.ts` | actions `shop.ts` (`toggleWishlistAction`) |
| FR-09 | `address.service.ts` | `src/lib/validators/account.ts`, `common.ts` (`nigerianPhone`, `nigerianState`) |
| FR-10 | `order.service.ts` (`getCheckoutQuote`, `placeOrder`) | Domain `pricing.ts` (`quoteCheckout`), `settings.service.ts`, `src/lib/money.ts` (`MAX_AMOUNT_KOBO`) |
| FR-11 | `order.service.ts` (`startPayment`, `cancelUnpaidOrder`) | actions `shop.ts` (`placeOrderAction`, `retryPaymentAction`, `cancelUnpaidOrderAction`), `src/lib/flutterwave.ts` |
| FR-12 | `order.service.ts` (`listCustomerOrders`, `getCustomerOrder`) | `OrderEvent` model |
| FR-13 | `order.service.ts` (`markDelivered` with customer actor) | actions `shop.ts` (`confirmDeliveryAction`) |
| FR-14 | `review.service.ts` (`createReview`) | `src/lib/validators/order.ts` (`reviewSchema`) |
| FR-15 | `notification.service.ts` | `src/lib/email.ts`, `src/components/shared/notification-bell.tsx`, `src/app/(storefront)/account/notifications/page.tsx` |
| FR-16 | actions `shop.ts` (`updateProfileAction`) | `validators/account.ts` (`profileSchema`) |
| FR-17 | `vendor.service.ts` (`applyAsVendor`, `resolveBankAccount`) | actions `vendor.ts` (`applyAsVendorAction`, `resolveAccountAction`), `flutterwave.ts` (`listBanks`, `resolveAccount`) |
| FR-18 | `vendor.service.ts` (`applyAsVendor` re-application path) | `src/lib/rbac.ts` (`requireVendor` redirects to `/sell`) |
| FR-19 | `analytics.service.ts` (`getVendorDashboard`) | `ledger.service.ts`, `src/app/vendor/page.tsx`, `src/components/charts/revenue-chart.tsx` |
| FR-20 | `product.service.ts` (`createProduct`, `updateProduct`) | Domain `specs.ts` (`specsFromForm`), `src/lib/storage.ts`, `validators/product.ts` |
| FR-21 | `product.service.ts` (`statusForSubmission`, `archiveProduct`, `deleteProduct`) | `settings.service.ts` (`autoApproveProducts`) |
| FR-22 | `product.service.ts` (`updateStock`, `listVendorProducts` low-stock filter, `countLowStock`) | actions `vendor.ts` (`updateStockAction`) |
| FR-23 | `order.service.ts` (`listVendorOrders`, `getVendorOrder`) | — |
| FR-24 | `order.service.ts` (`shipVendorOrder`, `markDelivered`, `cancelVendorOrder`, `reverseEarnings`, `restock`) | Domain `order-state.ts` (`assertTransition`) |
| FR-25 | `ledger.service.ts` (`getVendorBalances`, `listLedgerEntries`) | Domain `ledger.ts` |
| FR-26 | `payout.service.ts` (`requestPayout`, `listVendorPayouts`) | Domain `ledger.ts` (`validatePayoutAmount`), `MAX_AMOUNT_KOBO` |
| FR-27 | `review.service.ts` (`replyToReview`, `listVendorReviews`) | actions `vendor.ts` (`replyReviewAction`) |
| FR-28 | `vendor.service.ts` (`updateStoreSettings`, `updateBankDetails`) | `storage.ts`, `validators/vendor.ts` |
| FR-29 | `analytics.service.ts` (`getAdminDashboard`) | — |
| FR-30 | `vendor.service.ts` (`approveVendor`, `rejectVendor`, `suspendVendor`, `setVendorCommission`, `listVendors`) | `audit.service.ts`, actions `admin.ts` |
| FR-31 | `product.service.ts` (`moderateProduct`, `setFeatured`, `listProductsForAdmin`) | `audit.service.ts` |
| FR-32 | `admin.service.ts` (`saveCategory`, `deleteCategory`, `saveBrand`, `deleteBrand`) | Domain `specs.ts`, `validators/admin.ts` |
| FR-33 | `order.service.ts` (`listAllOrders`, `getOrderForAdmin`, `cancelVendorOrder`, `markDelivered`, `markRefunded`) | `payment.service.ts` (`reverifyPayment`) |
| FR-34 | `payout.service.ts` (`approvePayout`, `rejectPayout`, `finalisePayout`, `listPayouts`) | `flutterwave.ts` (`createTransfer`) |
| FR-35 | `admin.service.ts` (`listUsers`, `setUserBanned` (also suspends the store), `setUserRole`) | Better Auth admin plugin (`src/lib/auth.ts`) |
| FR-36 | `review.service.ts` (`setReviewHidden`, `listAllReviews`) | `src/app/admin/reviews/page.tsx` |
| FR-37 | `settings.service.ts` (`getSettings`, `updateSettings`) | `validators/admin.ts` (`settingsSchema`) |
| FR-38 | `audit.service.ts` (`audit`, `listAuditLogs`) | All administrative services |
| FR-39 | `order.service.ts` (`startPayment`) | `flutterwave.ts` (`initializePayment`) |
| FR-40 | `payment.service.ts` (`confirmPayment`, `fulfilPaidOrder`) | `src/app/api/payments/flutterwave/callback/route.ts`, `src/app/api/webhooks/flutterwave/route.ts`, `flutterwave.ts` (`verifyTransaction`, `isValidWebhookSignature`) |
| FR-41 | `order.service.ts` (`reserveStock`, `restock`) | `payment.service.ts` |
| FR-42 | `payment.service.ts` (ledger posting), `order.service.ts` (`markDelivered`) | Domain `pricing.ts`, `ledger.ts` (`releaseDate`), `src/lib/money.ts` (`applyBps`) |
| FR-43 | Domain `order-state.ts` (`deriveOrderStatus`) | `order.service.ts` (`syncOrderStatus`) |
| FR-44 | `payout.service.ts` (`handleTransferWebhook`, `finalisePayout`) | Webhook route, `flutterwave.ts` (`fetchTransfer`) |
| FR-45 | `notification.service.ts` (`notify`, `notifyAdmins`, `emailUser`) | `src/lib/email.ts` |
| FR-46 | `src/lib/rbac.ts`, `src/proxy.ts` | Ownership checks in services (`loadForActor`, `getOwnedProduct`, `where: { userId }` filters) |
| FR-47 | `src/lib/flutterwave.ts` (`simulatedGateway`, `getGateway`) | `src/lib/env.ts` (`paymentsSimulated`), `payment.service.ts` (`gatewayFor` lock-out), `src/app/(storefront)/checkout/simulate/page.tsx` |
| FR-48 | `src/lib/storage.ts` | `src/lib/env.ts` (`storageDriver`), `next.config.ts` (`images.remotePatterns`) |
| FR-49 | `src/lib/table.ts` (`parseTableQuery`, `tableHref`), `src/components/shared/data-table.tsx` (`SortHead`), `src/components/shared/table-toolbar.tsx` (`TableToolbar`, `FilterSelect`) | `src/server/queries/vendor-tables.ts`, `src/server/queries/admin-tables.ts` (sort whitelists), `src/components/shared/pagination-links.tsx`, list functions in the services |
| FR-50 | `src/app/api/export/[resource]/route.ts` | `src/lib/table.ts` (`toCsv`), `src/lib/rbac.ts` |
| FR-51 | `src/components/shared/theme.tsx` (`ThemeProvider`, `ThemeToggle`) | `src/app/globals.css` (`:root` and `.dark` tokens), `next-themes` |
| FR-52 | `service-listing.service.ts` (`listPublicServices`, `serviceCategoryCounts`, `getPublicService`, `listProviderServices`, `listFeaturedServices`, `publicServiceWhere`) | `src/lib/service-categories.ts`, `src/app/(storefront)/services/page.tsx`, `services/[slug]/page.tsx`, `src/components/services/service-card.tsx` |
| FR-53 | `service-request.service.ts` (`createServiceRequest`, `generateServiceReference`) | actions `services.ts` (`requestServiceAction`), `src/lib/validators/service.ts` (`serviceRequestSchema`), `src/components/services/request-form.tsx` |
| FR-54 | `service-request.service.ts` (`listCustomerServiceRequests`, `getCustomerServiceRequest`, `acceptQuote`, `closeServiceRequest`, `reviewServiceRequest`) | actions `services.ts` (`acceptQuoteAction`, `customerCancelRequestAction`, `reviewServiceAction`), `src/app/(storefront)/account/services/*` |
| FR-55 | `service-listing.service.ts` (`createService`, `updateService`, `setServicePaused`, `deleteService`, `listVendorServices`) | actions `services.ts`, `validators/service.ts` (`serviceSchema`), `src/components/vendor/service-form.tsx`, `src/app/vendor/services/*` |
| FR-56 | `service-request.service.ts` (`listVendorServiceRequests`, `getVendorServiceRequest`, `sendQuote`, `closeServiceRequest`, `completeServiceRequest`, `countNewServiceRequests`) | actions `services.ts` (`sendQuoteAction`, `providerCloseRequestAction`, `completeRequestAction`), `src/app/vendor/service-requests/*` |
| FR-57 | `service-request.service.ts` (`postServiceMessage`, `sendQuote`) | actions `services.ts` (`customerMessageAction`, `providerMessageAction`), `src/components/services/message-thread.tsx`, `notification.service.ts` |
| FR-58 | `service-listing.service.ts` (`listAdminServices`, `suspendService`, `reinstateService`), `service-request.service.ts` (`listAdminServiceRequests`) | `audit.service.ts`, actions `services.ts` (`suspendServiceAction`, `reinstateServiceAction`), `src/app/admin/services/page.tsx` |
| FR-59 | Domain `service-request.ts` (`canPerform`, `nextServiceStatus`) | `service-request.service.ts` (`transition`, `loadForActor`) |
