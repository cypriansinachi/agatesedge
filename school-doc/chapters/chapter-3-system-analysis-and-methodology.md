# CHAPTER THREE: SYSTEM ANALYSIS AND METHODOLOGY

<!-- This chapter covers the guideline's Project Proposal & SRS items (section 6.0A):
     methodology, functional and non-functional requirements, technology stack justification and project timeline.
     Full requirement wording: docs/01-requirements.md. Diagrams: docs/diagrams/png/.
     Sections 3.2 and 3.3 describe how requirements were gathered and how Agatesedge works today: make them match what actually happened. -->

## 3.1 Development Methodology

The system was developed using the **Agile** approach, applied as **iterative and incremental development**. In Agile development, working software is built in short iterations, each adding a usable slice of functionality that is reviewed before the next iteration begins (Beck et al., 2001; Sommerville, 2016). Practices were borrowed from Scrum, such as a prioritised list of requirements (the product backlog) and a review at the end of each iteration (Schwaber & Sutherland, 2020).

Agile was chosen instead of the traditional **Waterfall** model, in which each phase (requirements, design, implementation, testing) is completed before the next starts (Royce, 1970), for the following reasons:

1. **Changing requirements.** Requirements from the host organisation became clearer once its management could see working screens. Agile accepts such changes; Waterfall makes them expensive.
2. **Early risk reduction.** The riskiest parts of the system, payment verification and order splitting across vendors, were built and tested early instead of at the end.
3. **Continuous testing.** Automated tests were written alongside each feature, so defects were found while the code was still fresh (see Section 4.6).
4. **Fixed time frame.** The semester has a fixed end date. Building in increments guaranteed that a working system existed at every stage, even if lower-priority features had to be dropped.

The work was organised into six iterations:

| Iteration | Goal | Main deliverables |
|---|---|---|
| 1 | Foundation | Project setup, database schema and migrations, authentication, roles and access control |
| 2 | Catalogue and storefront | Categories with specification templates, brands, product listing and detail pages, search and filters |
| 3 | Cart, checkout and payment | Cart and wishlist, address book, checkout split by vendor, Flutterwave integration, payment simulator |
| 4 | Vendor back office | Vendor application with bank verification, product and inventory management, order queue, shipping, earnings ledger, payouts |
| 5 | Administration | Vendor approval, product moderation, order intervention, payout processing, users, settings, audit log, dashboards |
| 6 | Hardening, testing and deployment | Concurrency and payment-integrity fixes, unit/integration/end-to-end tests, documentation, deployment to Vercel |

Source code was managed with **Git** and hosted on **GitHub**, as the PRJ 497 guideline requires.

## 3.2 Requirement Gathering Methods

The following methods were used to gather the requirements:

1. **Interviews with the host organisation.** Discussions with the management of Agatesedge **[CONFIRM: who was interviewed, e.g. "the Managing Director and the sales lead", and roughly when]** established how the company sells today, how it works with its suppliers, what problems it faces, and what it expects from an online platform. Topics included product categories, commission, delivery, payment preferences and how vendors should be approved.
2. **Observation.** **[CONFIRM: describe what you observed, e.g. "how walk-in and WhatsApp orders are taken and recorded"]**. Observation showed how orders, stock and payments are currently recorded and where errors and delays occur.
3. **Review of existing platforms.** Jumia, Konga, Jiji and social-commerce channels were studied (Section 2.3) to identify features customers already expect and gaps the new system should fill.
4. **Document and API review.** The documentation of the Flutterwave payment gateway was studied to determine how payments are collected and verified, how bank accounts are verified and how transfers to vendors are made (Flutterwave, n.d.).
5. **Prototyping.** Working versions of the system were shown to the host organisation at the end of iterations, and its feedback was used to refine the requirements **[CONFIRM: or remove this item if no demonstration took place]**.

## 3.3 Analysis of the Existing System

### 3.3.1 Description of the existing system

Agatesedge currently sells through **[CONFIRM: e.g. walk-in sales, phone calls and WhatsApp]**. The typical sales process is as follows **[CONFIRM: adjust each step to match reality]**:

1. A customer contacts Agatesedge in person, by phone or by WhatsApp and asks for a product.
2. Staff check whether the item is in stock. If it is not, they call partner suppliers to find it and agree a price.
3. The customer pays by bank transfer or cash. Staff confirm the transfer by checking the bank account or a transfer screenshot.
4. The item is handed over at the office, or delivered through a courier or dispatch rider arranged by phone.
5. Sales, stock and amounts owed to suppliers are recorded in **[CONFIRM: notebooks, spreadsheets or chat messages]**, and suppliers are paid manually.

### 3.3.2 Problems of the existing system

| Problem | Effect |
|---|---|
| Sales depend on walk-in visits, calls and chats | Limited reach beyond Agatesedge's location; sales stop outside working hours |
| No online catalogue with specifications | Customers cannot compare products; staff repeat the same answers for every enquiry |
| Stock spread across Agatesedge and its suppliers, with no shared record | Items are promised and then found to be out of stock; time is spent calling suppliers |
| Manual payment confirmation from bank alerts or screenshots | Slow and open to fake transfer screenshots |
| No neutral holding of payment | Customers fear paying in advance; suppliers fear non-payment |
| Manual records of sales and supplier balances | Errors and disputes over what each supplier is owed; no reliable reports |
| No formal vetting of suppliers or audit trail | Risk of substandard products under Agatesedge's name; no record of who decided what |

## 3.4 The Proposed System

### 3.4.1 Overview

The proposed system, named **Agatesedge**, is a web-based multi-vendor marketplace with three portals in one application:

1. **Storefront** for guests and customers: browse, search, compare, buy from several vendors in one checkout, pay online, track each shipment, confirm delivery and review products.
2. **Vendor Center** for approved vendors: manage products and stock, fulfil orders, view earnings and request payouts.
3. **Administration console** for Agatesedge staff: approve vendors, moderate products, manage the catalogue, oversee orders and refunds, process payouts, manage users and settings, and review the audit log.

The system integrates with **Flutterwave** for payments, bank-account verification and transfers, with an **email server** for notifications, and with **cloud storage** for product images.

### 3.4.2 How the proposed system solves the identified problems

| Problem (Section 3.3.2) | Solution in the proposed system |
|---|---|
| Limited reach | Online storefront available at all times on phones and computers |
| No catalogue with specifications | Categories with specification templates, so every product of a category shows the same comparable fields |
| No shared stock record | Each vendor maintains stock in the system; stock is checked at checkout and reduced automatically when payment is confirmed |
| Manual payment confirmation | Every payment is verified directly with Flutterwave before an order is marked paid |
| No neutral holding of payment | Vendor earnings are held until delivery plus a configurable hold period |
| Manual supplier balances | Automatic ledger per vendor showing sales, commission, held and available amounts, and payouts |
| No vetting or audit trail | Vendor applications with bank verification and approval; product moderation; audit log of every administrative action |

### 3.4.3 Business rules

| ID | Rule | Default value |
|---|---|---|
| BR-01 | A checkout creates one shipment per vendor. | — |
| BR-02 | Shipping is a flat fee per vendor shipment, waived when the shipment subtotal reaches the free-shipping threshold (if set). | ₦2,500 per shipment |
| BR-03 | Commission is charged on the product subtotal only; a vendor-specific rate overrides the platform default. | 10% |
| BR-04 | Vendor net earnings = subtotal + shipping − commission. | — |
| BR-05 | Earnings are held until delivery, then for a hold period after delivery. | 3 days |
| BR-06 | A payout must be at least the minimum payout and at most the available balance; the amount is reserved immediately. | Minimum ₦5,000 |
| BR-07 | Only active products of approved vendors are visible or purchasable. | — |
| BR-08 | New products need administrator approval unless automatic approval is switched on. | Approval required |
| BR-09 | A customer may review an item only after delivery, once per purchased item. | — |
| BR-10 | A shipment can be cancelled only before it is shipped. | — |

### 3.4.4 Users of the system

| Actor | Description |
|---|---|
| Guest | Anonymous visitor who browses the catalogue; must register to buy. |
| Customer | Registered buyer who manages a cart, addresses and orders, pays online, tracks shipments and writes reviews. |
| Vendor applicant | Customer who has applied to sell and is awaiting a decision or was rejected. |
| Vendor | Seller with an approved store who manages products, stock, orders, earnings and payouts. |
| Administrator | Agatesedge staff member who governs vendors, products, orders, payouts, users and settings. |
| Flutterwave | External payment provider: hosted checkout, payment verification, bank list, account-name verification and transfers. |
| Email server | External system that delivers notification emails. |

## 3.5 Functional Requirements

The functional requirements state what the system shall do. Each has a stable identifier that the test cases in Chapter Four refer to.

### 3.5.1 Customer and guest

| ID | Requirement |
|---|---|
| FR-01 | Register, sign in and sign out; new users receive the customer role. |
| FR-02 | Display the category tree and home-page product sections; only active products of approved vendors are shown. |
| FR-03 | Keyword search over product name, description, brand and category. |
| FR-04 | Filter by category, brand, price range, condition, rating and stock; sort; paginate; keep filters in the URL so results can be shared. |
| FR-05 | Product page with images, price and discount, stock, condition, warranty, specification table, vendor, reviews and related products. |
| FR-06 | Public store page for each approved vendor. |
| FR-07 | Cart with quantity limits (10 per item, and no more than stock); vendors cannot buy their own products; unavailable items are flagged and block checkout. |
| FR-08 | Wishlist. |
| FR-09 | Address book with validation of Nigerian phone numbers and states; one default address. |
| FR-10 | Checkout of the whole cart in one transaction, split into one shipment per vendor, with shipping, commission and total shown before payment. |
| FR-11 | Payment through Flutterwave hosted checkout (card, transfer, USSD); retry of failed payments; cancellation of unpaid orders. |
| FR-12 | Order history and per-shipment tracking with status timeline, courier and tracking number. |
| FR-13 | Customer confirms delivery of a shipped shipment. |
| FR-14 | Customer reviews an item (1–5 stars and a comment) only after delivery, once per item. |
| FR-15 | In-app and email notifications of important events. |
| FR-16 | Update profile name. |

### 3.5.2 Vendor

| ID | Requirement |
|---|---|
| FR-17 | Apply to sell with store details and a bank account whose name is verified through Flutterwave. |
| FR-18 | View application status; correct and resubmit a rejected application. |
| FR-19 | Dashboard with sales, earnings, balances, rating, pending orders, low-stock count, 30-day sales chart, top products and recent orders. |
| FR-20 | Create and edit products with category-specific specifications and one to six images. |
| FR-21 | Save products as drafts or submit them for review; archive; delete products that have never been ordered. |
| FR-22 | Inventory view with quick stock editing and a low-stock filter. |
| FR-23 | Order queue filtered by status, with shipment details and delivery address. |
| FR-24 | Mark shipments as shipped (with courier and tracking number) or delivered; cancel before shipping, which restores stock, reverses earnings and flags a refund. |
| FR-25 | Earnings ledger showing available, held, lifetime and paid-out amounts; earnings become available after delivery plus the hold period. |
| FR-26 | Request a payout between the minimum and the available balance, to the verified bank account. |
| FR-27 | Reply publicly to product reviews. |
| FR-28 | Update store details and change the payout bank account (re-verified). |

### 3.5.3 Administrator

| ID | Requirement |
|---|---|
| FR-29 | Dashboard with gross merchandise value, paid orders, commission, customers, vendors, items needing action, 30-day chart, top vendors and sales by category. |
| FR-30 | Approve, reject (with reason), suspend and reinstate vendors; set a vendor-specific commission. |
| FR-31 | Approve or reject products awaiting review; take down live products; feature products on the home page. |
| FR-32 | Manage categories (two levels, with specification templates) and brands. |
| FR-33 | Oversee orders: cancel unshipped shipments, mark deliveries, record refunds, re-verify pending payments. |
| FR-34 | Approve payouts by Flutterwave transfer or manual payment, or reject them (returning the funds). |
| FR-35 | Manage users: change roles, ban and unban (a ban signs the user out everywhere and suspends their store). |
| FR-36 | Hide and restore reviews. |
| FR-37 | Configure commission, hold period, shipping fee, free-shipping threshold, minimum payout and automatic product approval. |
| FR-38 | Record every administrative action in an audit log and allow it to be browsed. |

### 3.5.4 System behaviour

| ID | Requirement |
|---|---|
| FR-39 | Before payment, re-check stock, create a payment record with a unique reference and obtain a Flutterwave checkout link. |
| FR-40 | Confirm payments from both the browser redirect and the webhook, always re-verifying reference, status, currency and amount with Flutterwave, and apply each payment exactly once. |
| FR-41 | Reserve stock at payment confirmation so stock never becomes negative; cancel and flag for refund any shipment whose stock ran out. |
| FR-42 | Post a sale credit and a commission debit to each vendor's ledger on payment; start the hold period on delivery. |
| FR-43 | Derive the overall order status from the status of its shipments. |
| FR-44 | Process Flutterwave transfer results for payouts, returning funds when a transfer fails. |
| FR-45 | Create notifications in the same transaction as the event; send emails so that an email failure never breaks an operation. |
| FR-46 | Restrict every page and action by authentication, role and ownership of the record. |
| FR-47 | Provide a payment simulator for demonstration and testing, which is locked out when real payments are on. |
| FR-48 | Store uploaded images locally, in Vercel Blob or in Cloudinary. |
| FR-49 | Data tables with search, filters, sorting and pagination held in the URL. |
| FR-50 | CSV export of table views, restricted to the vendor's own data or to administrators. |
| FR-51 | Light, dark and system colour themes. |

## 3.6 Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Security | Passwords are stored only as salted, slow hashes (scrypt). |
| NFR-02 | Security | Sessions use signed, `httpOnly`, `SameSite=Lax` cookies (`Secure` over HTTPS) with a 7-day expiry. |
| NFR-03 | Security | Authorisation is enforced on the server for every page and action, including ownership checks; hiding buttons is never relied on. |
| NFR-04 | Security | All input is validated on the server against schemas before reaching business logic. |
| NFR-05 | Payment integrity | Payment outcomes from the browser or webhook are never trusted; each is verified with Flutterwave, and webhooks are authenticated with a shared secret. |
| NFR-06 | Security | Sign-in endpoints are rate-limited (100 requests per minute) in production. |
| NFR-07 | Security | Image uploads are limited to JPEG, PNG, WebP and GIF, 4 MB each, stored under random names. |
| NFR-08 | Privacy | Card data is never stored; card entry happens only on Flutterwave's hosted page. |
| NFR-09 | Integrity | Money is stored as whole kobo and rates as basis points, with one defined rounding rule. |
| NFR-10 | Integrity | Every multi-step business operation runs in a single database transaction. |
| NFR-11 | Concurrency | Simultaneous operations cannot oversell stock, confirm a payment twice, pay a payout twice or overdraw a vendor balance. |
| NFR-12 | Auditability | Ledger entries are never edited or deleted; corrections are new entries; administrative actions are logged. |
| NFR-13 | Performance | Pages send a prerendered shell immediately and stream data; frequently read data is cached; lists are paginated and indexed. |
| NFR-14 | Performance | Target: meaningful content within 2.5 seconds on a typical 4G phone; actions complete within 1 second excluding external providers. |
| NFR-15 | Usability | Responsive from small phones to desktops; accessible components with keyboard and screen-reader support; clear messages; naira formatting. |
| NFR-16 | Maintainability | Layered code in strict TypeScript, with versioned database migrations, linting and type checking. |
| NFR-17 | Testability | Business rules testable without a database; services testable against a real test database; payment provider replaceable by a simulator. |
| NFR-18 | Scalability | Stateless application servers, so the system can run on serverless infrastructure and scale horizontally. |
| NFR-19 | Reliability | Payment confirmation does not depend on a single channel; administrators can re-verify payments; email failures are isolated. |
| NFR-20 | Portability | Development environment reproducible with Docker Compose; configuration through environment variables. |

## 3.7 Use Case Diagram and Descriptions

### 3.7.1 Use case diagrams

Figure 3.1 shows the actors and the main groups of use cases. Figures 3.2 to 3.4 show the use cases of each human actor in detail.

![Figure 3.1: Use case overview](../../docs/diagrams/png/uc-overview.png)

*Figure 3.1: Use case overview of the Agatesedge system*

![Figure 3.2: Customer use cases](../../docs/diagrams/png/uc-customer.png)

*Figure 3.2: Customer use cases*

![Figure 3.3: Vendor use cases](../../docs/diagrams/png/uc-vendor.png)

*Figure 3.3: Vendor use cases*

![Figure 3.4: Administrator use cases](../../docs/diagrams/png/uc-admin.png)

*Figure 3.4: Administrator use cases*

### 3.7.2 Use case descriptions

**Table 3.1: Use case — Check out a multi-vendor order**

| Field | Description |
|---|---|
| Primary actor | Customer |
| Secondary actor | Flutterwave |
| Preconditions | Customer is signed in; the cart has at least one item and no availability problems; the customer has a delivery address. |
| Main flow | 1. Customer selects an address and clicks *Pay*. 2. System groups cart items by vendor and computes each shipment's subtotal, shipping and commission. 3. System creates the order with one shipment per vendor, copying the address and item details. 4. System re-checks stock, creates a payment record with a unique reference and redirects the customer to Flutterwave. 5. Customer pays. 6. System verifies the payment with Flutterwave, reserves stock, marks shipments as processing, credits each vendor's ledger (held), clears the purchased items from the cart and notifies the customer and vendors. 7. Customer sees the payment result. |
| Alternative flows | 4a. A product is no longer available: checkout stops with a message. 5a. Customer abandons payment: the order stays unpaid and can be retried or cancelled. 6a. Verification fails or the amount or currency is wrong: payment marked failed; customer may retry. 6b. Duplicate confirmation (webhook after redirect): ignored. 6c. A shipment's stock ran out: that shipment is cancelled and flagged for refund; the rest proceed. |
| Postconditions | Order paid; stock reduced; vendor earnings recorded and held. |
| Requirements | FR-10, FR-11, FR-39 – FR-43 |

**Table 3.2: Use case — Approve or reject a vendor application**

| Field | Description |
|---|---|
| Primary actor | Administrator |
| Preconditions | A vendor application is pending. |
| Main flow | 1. Administrator opens the application and reviews store, contact, CAC and verified bank details. 2. Administrator approves. 3. System marks the store approved, gives the user the vendor role, writes an audit entry and notifies the applicant in-app and by email. |
| Alternative flows | 2a. Administrator rejects with a reason (at least 5 characters): the applicant is notified and may correct and re-apply. |
| Postconditions | The applicant can open the Vendor Center and list products. |
| Requirements | FR-17, FR-18, FR-30, FR-38 |

**Table 3.3: Use case — Request a payout**

| Field | Description |
|---|---|
| Primary actor | Vendor |
| Secondary actors | Administrator, Flutterwave |
| Preconditions | Store is approved; available balance is at least the minimum payout. |
| Main flow | 1. Vendor enters an amount. 2. System locks the vendor's wallet, recomputes the available balance, validates the amount, records the payout request with a copy of the bank details and reserves the funds. 3. Administrators are notified. 4. Administrator approves; the system sends a Flutterwave transfer (or records a manual payment). 5. On success the payout is marked paid and the vendor is notified. |
| Alternative flows | 2a. Amount below the minimum or above the available balance: refused. 4a. Administrator rejects: funds returned to the vendor's balance. 5a. Transfer fails: payout marked failed and funds returned. |
| Postconditions | Vendor's available balance reduced by the amount paid. |
| Requirements | FR-26, FR-34, FR-44 |

## 3.8 Technology Stack Justification

| Concern | Technology chosen | Alternatives considered | Justification |
|---|---|---|---|
| Web framework | Next.js 16 (React 19) | Laravel (PHP), Django (Python), Express with a separate React app | One TypeScript codebase for the interface and the server logic; server-side rendering for fast pages on mobile networks; Server Actions remove the need to hand-write an API for every form; first-class hosting on Vercel |
| Language | TypeScript (strict mode) | JavaScript, PHP | Static typing catches errors at compile time, for example mixing up naira and kobo values |
| Database | PostgreSQL 16 | MySQL, MongoDB | Reliable ACID transactions and row locking needed for money and stock; JSON columns for flexible product specifications; free managed hosting (Neon) |
| Data access | Prisma 7 ORM | Drizzle, TypeORM, raw SQL | Typed database client generated from a readable schema; versioned migrations; transactions |
| Authentication | Better Auth | Auth.js, Clerk | Self-hosted, so user data stays in Agatesedge's own database with no per-user fees; secure defaults (scrypt hashing, `httpOnly` cookies, rate limiting); built-in roles and bans |
| Validation | Zod | Yup, manual checks | One schema validates a form on the server and also defines its TypeScript type |
| User interface | Tailwind CSS and shadcn/ui (Radix) | Bootstrap, Material UI | Accessible components with keyboard and screen-reader support; consistent styling; small CSS bundle |
| Charts | Recharts | Chart.js | Simple React API for dashboard charts |
| Payments | Flutterwave v3 | Paystack, Interswitch, Stripe | Card, bank transfer and USSD in one hosted checkout; bank list, account-name verification and transfers from one provider, all needed for vendor onboarding and payouts; free test mode. Stripe does not support Nigerian merchant accounts. |
| Email | Nodemailer (SMTP) | Provider-specific SDKs | Works with any email provider; Mailpit captures emails during development |
| Image storage | Vercel Blob (production), local disk (development) | Amazon S3, Cloudinary | No setup in development; Vercel Blob is provisioned from the hosting dashboard and served from a CDN |
| Testing | Vitest, Playwright | Jest, Cypress | Fast TypeScript-native unit and integration tests; real-browser end-to-end tests |
| Hosting | Vercel, Neon PostgreSQL | VPS, Render, Railway | No servers to administer; automatic HTTPS and CDN; free tiers sufficient for evaluation |
| Version control | Git and GitHub | GitLab | Required by the guideline; history of every change |

## 3.9 Project Timeline

The project was planned within the PRJ 497 submission window (28 September to 29 November 2026) and follows the three phases of the guideline: initiation and planning, execution and development, and testing, deployment and closure.

**Table 3.4: Project timeline (Gantt chart)**

| Activity | W1<br>28 Sep | W2<br>5 Oct | W3<br>12 Oct | W4<br>19 Oct | W5<br>26 Oct | W6<br>2 Nov | W7<br>9 Nov | W8<br>16 Nov | W9<br>23 Nov |
|---|---|---|---|---|---|---|---|---|---|
| **Phase 1: Initiation and planning** | | | | | | | | | |
| Group formation and supervisor meetings | ■ | ■ | | | | | | | |
| Topic selection and approval | | | ■ | ■ | | | | | |
| Engagement with Agatesedge and acceptance letter | | | | ■ | ■ | ■ | ■ | ■ | |
| Requirement gathering and analysis | | | | ■ | ■ | | | | |
| Literature review | | | | ■ | ■ | ■ | | | |
| **Phase 2: Execution and development** | | | | | | | | | |
| System and database design | | | | | ■ | ■ | | | |
| Implementation (iterations 1–5) | | | | | | ■ | ■ | ■ | |
| **Phase 3: Testing, deployment and closure** | | | | | | | | | |
| Testing and hardening (iteration 6) | | | | | | | ■ | ■ | |
| Deployment | | | | | | | | ■ | |
| Documentation and chapter submissions | | | | | | | | ■ | ■ |

<!-- [CONFIRM] Adjust the shaded weeks to match when each activity actually happened. -->
