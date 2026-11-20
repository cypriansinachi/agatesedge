# CHAPTER ONE: INTRODUCTION

<!-- Items marked [CONFIRM: …] are facts about Agatesedge that only you can supply. Replace each one before submission. -->

## 1.1 Background of the Study

Electronic commerce (e-commerce) is the use of the Internet, the web and mobile applications to carry out business transactions between organisations and individuals (Laudon & Traver, 2021). Over the last two decades it has moved from a novelty to a mainstream retail channel, and it now covers the whole buying process: product discovery, comparison, ordering, payment, delivery tracking and after-sales feedback (Turban et al., 2018).

Nigeria offers favourable conditions for e-commerce. The country has a population of more than 200 million people, and the Nigerian Communications Commission reported more than 157 million active internet subscriptions in May 2026, almost all of them on mobile networks (Nigerian Communications Commission [NCC], 2026). Small businesses dominate the economy. The national survey of micro, small and medium enterprises (MSMEs) counted 39.65 million MSMEs, contributing about 46.3% of national gross domestic product (Small and Medium Enterprises Development Agency of Nigeria [SMEDAN] & National Bureau of Statistics [NBS], 2021). Bringing these businesses online is therefore an important part of Nigeria's digital economy.

Electrical materials and consumer electronics are among the largest and fastest-moving retail categories in Nigeria. These include cables, switches, breakers, solar and power equipment, networking equipment, phones, laptops and accessories. A large share of this trade still runs through dense physical clusters of independent traders. The best known are Computer Village in Ikeja and Alaba International Market in Lagos, and similar clusters exist in Abuja, Onitsha, Ibadan, Enugu and Port Harcourt. Traders in these markets increasingly sell online, but mostly through informal channels such as WhatsApp catalogues, Instagram pages and classified-advertisement websites. None of these channels provides an integrated process for orders, payment, inventory or settlement.

The **multi-vendor marketplace** model addresses this gap. In this model, one operator runs a single website on which many independent vendors list and sell their products. Customers buy from several vendors in one cart and one payment, and the operator vets the vendors, collects payment and settles each vendor's share after deducting a commission (Bakos, 1998; Wang & Archer, 2007). General-purpose marketplaces such as Jumia and Konga follow this model in Nigeria. However, a specialist operator with technical knowledge of electrical and electronic products can offer something they do not: structured technical specifications, verified specialist vendors, and a buyer-protection process tuned to high-value equipment.

This project applies the marketplace model to the electrical and electronics trade for a real Nigerian organisation, **Agatesedge Electrical & Construction Engineering**. It falls under the *Digital Economy* specialisation of the PRJ 497 guideline (Software/Website for SMEs: e-commerce platform for a local business).

## 1.2 Background of the Host Organisation

Agatesedge Electrical & Construction Engineering ("Agatesedge") is a Nigerian electrical and construction engineering firm. **[CONFIRM: registration, e.g. "registered with the Corporate Affairs Commission (CAC) as a business name / limited company, number …"]** It is based in **[CONFIRM: address, city and state]** and was established in **[CONFIRM: year]**.

The firm provides electrical installation and construction engineering services **[CONFIRM: list the main services, e.g. building wiring, solar installation, structured cabling]**. It also supplies the materials and equipment these services need: electrical supplies, computer networking equipment, solar and power equipment, phones, laptops and accessories. Its customers include **[CONFIRM: e.g. households, contractors, small businesses, schools]**.

Agatesedge currently sells through **[CONFIRM: describe how sales happen today, e.g. walk-in sales at its office or shop, phone calls and WhatsApp messages, referrals from installation clients]**. When an item is not in its own stock, it sources the item from **[CONFIRM: e.g. partner traders and suppliers in Lagos markets]**. Records of stock, orders and payments are kept **[CONFIRM: e.g. in notebooks, spreadsheets and chat histories]**.

The management of Agatesedge intends to grow its retail business beyond its physical location and to bring its partner suppliers onto a single online platform that the company operates and controls. For this reason the organisation accepted to host this project and signed the project acceptance letter. It will act as the **marketplace operator (administrator)** of the system, and its partner suppliers will act as **vendors**. The industry contact person for the project is **[CONFIRM: name and position]**.

## 1.3 Statement of the Problem

Agatesedge, its partner suppliers and their customers face the following problems:

1. **Fragmented supply.** Products are spread across many independent sellers. A customer who needs, for example, a solar inverter, a set of batteries and a network switch must locate, negotiate with and pay several sellers separately. There is no single view of price, availability or delivery status.
2. **Product authenticity and trust.** Counterfeit, refurbished-sold-as-new and substandard products are a widely reported concern in the electrical and electronics trade. Customers cannot easily verify the identity, track record or accountability of an online seller, and product listings rarely state technical specifications in a consistent, comparable form.
3. **Payment trust.** Many Nigerian online shoppers prefer to pay on delivery because they fear paying a seller who then fails to deliver (Chiejina & Olamide, 2014). Sellers, in turn, bear the cost of failed or refused deliveries. There is no neutral party that holds the buyer's payment until the goods are delivered.
4. **Manual vendor management.** Small vendors typically keep inventory, sales and earnings records manually. They have no dashboard for stock levels, no structured order queue and no reliable statement of what they are owed after fees.
5. **Settlement and reconciliation.** When one party collects payment on behalf of several vendors, each vendor needs a transparent account of commission, cancellations, refunds and withdrawals. The operator needs controls that prevent double withdrawals and errors in money arithmetic.
6. **Governance.** A marketplace operator needs tools to vet sellers before they trade, moderate listings, intervene in problem orders and keep an auditable record of administrative actions. Agatesedge has no such tools today.

The project therefore addresses the question: *how can a single web-based system combine a multi-vendor storefront for customers, a back office for vendors and a governance console for the operator, while handling payment collection, order splitting, vendor settlement and payouts correctly and securely?*

## 1.4 Aim and Objectives of the Study

**Aim.** The aim of this study is to design and implement an integrated web-based e-commerce marketplace and vendor management system for Agatesedge Electrical & Construction Engineering. Through this system, verified vendors sell electrical and electronic products to customers across Nigeria, with secure online payment, fulfilment per vendor, and transparent vendor earnings and payouts.

**Objectives.** The specific objectives are to:

1. Analyse the requirements of the three user groups (customers, vendors and administrators) and of the external payment provider, and specify them as numbered functional and non-functional requirements.
2. Design a layered system architecture and a normalised relational database for a multi-vendor marketplace, including order splitting, a vendor wallet ledger and an audit trail.
3. Implement a customer storefront with category browsing, keyword search, filtering, product specification tables, a cart, a wishlist and a single checkout across several vendors.
4. Integrate an online payment gateway (Flutterwave) with server-side verification of every payment.
5. Implement a vendor back office for onboarding with bank-account verification, product and inventory management, order fulfilment, earnings tracking and payout requests.
6. Implement an administration console for vendor approval, product moderation, catalogue management, order intervention, payout processing, user management, platform settings and audit logging.
7. Enforce security controls: authentication, role-based access control, input validation, payment integrity, safety under concurrent use and exact money arithmetic.
8. Test the system at unit, integration and end-to-end levels, and deploy it online for evaluation.

## 1.5 Significance of the Study

The study is significant to the following groups:

- **Agatesedge.** The system gives the organisation an online sales channel that reaches customers beyond its physical location, a commission-based revenue stream from partner vendors, and full control over which vendors and products appear under its name. The administration console, dashboard and audit log support informed, accountable management.
- **Vendors.** Partner suppliers gain an online store without building their own website, a dashboard for sales and stock, a structured order queue, and a transparent ledger showing exactly what they have earned, what is on hold and what has been paid out.
- **Customers.** Customers can compare products from several verified vendors in one place, read verified-purchase reviews and consistent technical specifications, and pay once for items from several sellers. The hold on vendor earnings until delivery gives them a level of buyer protection that informal channels do not.
- **The Nigerian digital economy.** The project shows how a local SME can move its trade online with a secure, well-engineered platform, in line with national digital transformation goals.
- **Students and researchers.** The design documentation, especially the handling of payment verification, concurrency and settlement, can serve as a reference for future projects on online marketplaces.

## 1.6 Scope and Limitations of the Study

### 1.6.1 Scope

The system covers the following functional areas:

| Area | Functionality included |
|---|---|
| Storefront | Two-level category tree; home page product sections (featured, deals, best sellers, new arrivals); keyword search; filters by category, brand, price, condition, rating and stock; sorting and pagination; product pages with images and specification tables; vendor store pages; reviews and ratings |
| Customer account | Registration and sign-in; address book; cart; wishlist; order history; tracking of each shipment; delivery confirmation; reviews of delivered items; in-app and email notifications |
| Checkout and payment | One checkout across many vendors, automatically split into one shipment per vendor; flat shipping fee per shipment with an optional free-shipping threshold; payment through Flutterwave hosted checkout (card, bank transfer, USSD); retry and cancellation of unpaid orders |
| Vendor back office | Application with bank-account name verification; approval workflow; dashboard; product management with category-specific specification fields and up to six images; inventory with low-stock alerts; order queue; shipping with carrier and tracking number; cancellations; earnings ledger with hold period; payout requests; review replies; store and bank settings |
| Administration | Dashboard; vendor approval, rejection, suspension and commission overrides; product moderation and featuring; categories and brands; order oversight and refunds; payout approval; user roles and bans; review moderation; platform settings; audit log |
| Interface | Responsive design for phones and desktops; light and dark themes; searchable, sortable tables with CSV export |

### 1.6.2 Limitations

1. **Payment mode.** For evaluation the system runs with Flutterwave in test mode or with a built-in payment simulator, so no real money moves. Going live requires live Flutterwave keys and Agatesedge's own merchant account.
2. **Amount limit.** Money is stored as whole kobo in 32-bit database columns, so a single amount (product price, order total or payout) is limited to ₦20,000,000. Totals across many records are not affected.
3. **Search.** Keyword search uses case-insensitive text matching. It does not rank results by relevance or tolerate spelling mistakes.
4. **Category depth.** The category tree is limited to two levels (category and sub-category).
5. **Account security features.** Email verification and password reset are not yet implemented.
6. **Delivery.** Delivery is done by third-party couriers outside the system. Vendors record the courier name and tracking number manually, and shipping is a flat fee rather than a live courier quote.
7. **Features left for future work.** Product variants (for example, one listing in several colours), discount coupons, buyer-to-seller messaging, a formal returns and disputes process, automated refunds through the payment gateway, and native mobile apps.
8. **Time.** The project was carried out within one academic semester, which limited the number of features and the length of user testing with Agatesedge.

## 1.7 Definition of Terms

| Term | Meaning in this study |
|---|---|
| E-commerce | The buying and selling of goods and services over the Internet. |
| Multi-vendor marketplace | A website on which many independent sellers list products and customers buy from several of them in one checkout, operated by a single organisation. |
| Vendor | An independent seller approved to sell on the marketplace. |
| Vendor management system | The tools a marketplace operator and its vendors use to onboard vendors and manage their products, orders, earnings and payouts. |
| Marketplace operator | The organisation that runs the marketplace and governs its vendors; in this study, Agatesedge. |
| Shipment (vendor order) | The part of a customer's order that one vendor fulfils. An order with items from three vendors has three shipments. |
| Commission | The percentage of each sale that the operator keeps as its fee. |
| Hold period | The number of days after delivery before a vendor's earnings from a sale can be withdrawn. |
| Ledger | A permanent, append-only record of every amount credited to or debited from a vendor's earnings. |
| Payout | A transfer of a vendor's available earnings to the vendor's bank account. |
| Payment gateway | A service (here, Flutterwave) that collects card, bank-transfer and USSD payments on behalf of a website. |
| Webhook | A message that an external service such as a payment gateway sends to the system automatically when an event, such as a completed payment, happens. |
| Role-based access control (RBAC) | Restricting what each user can see and do according to their role (customer, vendor or administrator). |
| Kobo | One hundredth of a naira (₦1 = 100 kobo). The system stores all money in kobo. |
| SME / MSME | Small and medium enterprise / micro, small and medium enterprise. |

## 1.8 Organisation of the Study

This report is organised in five chapters. Chapter One introduces the study, the host organisation, the problem, the aim and objectives, and the scope. Chapter Two reviews the concepts, theories, existing systems and related studies on which the work is based. Chapter Three describes the development methodology, analyses the existing system and specifies the requirements of the proposed system. Chapter Four presents the design, implementation, testing and deployment of the system. Chapter Five summarises the work, evaluates it against the objectives, and gives conclusions and recommendations.
