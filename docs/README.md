# Agatesedge Design Documentation

This folder contains the academic design documentation for the final-year project **"Design and Implementation of an Integrated Web-Based E-Commerce Marketplace and Vendor Management System"**. The system, **Agatesedge**, is a multi-vendor electronics marketplace for Nigeria in which customers buy from many verified vendors in a single checkout, vendors manage their stores, inventory, orders and earnings, and administrators govern vendors, the catalogue, commissions and payouts.

All descriptions are derived from the implemented source code (Next.js 16, TypeScript, PostgreSQL 16, Prisma 7, Better Auth, Flutterwave), and the screenshots in the user manual were captured from the running system.

---

## Documents

| File | Contents | Report chapter |
|---|---|---|
| [01-requirements.md](01-requirements.md) | Background, problem statement (Nigerian electronics retail context), aim and objectives, scope and limitations, stakeholders and actors, functional requirements FR-01 – FR-59, non-functional requirements NFR-01 – NFR-22, business rules, requirements traceability | Chapter 1 (Introduction: problem statement, aim, objectives, scope); Chapter 3 (System analysis: requirements) |
| [02-architecture.md](02-architecture.md) | Layered architecture and its justification, architecture diagram, source organisation and route map, request lifecycle (Partial Prerendering and Server Actions), deployment architecture, technology justification, security design, cross-cutting services, user-interface design (themes, typography, motion, URL-driven data tables and CSV export), services module | Chapter 3 (System design: architecture, security); Chapter 4 (Implementation: tools and technologies) |
| [03-database.md](03-database.md) | Entity-relationship diagrams, data dictionary of all 28 tables (including the four services tables), enumerations, indexes, referential actions, normalisation and deliberate denormalisation, vendor wallet ledger design, seed data | Chapter 3 (Database design) |
| [04-uml.md](04-uml.md) | Use-case diagrams and descriptions, sequence diagrams (checkout and payment, vendor onboarding, fulfilment and earnings, payouts, service requests), activity diagrams, state-machine diagrams (including the service request), class diagrams, design patterns | Chapter 3 (System modelling) |
| [05-testing.md](05-testing.md) | Test strategy and levels, environment and test data, automated test design, manual/user-acceptance test cases TC-01 – TC-82 mapped to requirements, requirement coverage matrix, NFR verification, automated test results (UT-01 – UT-25, IT-01 – IT-41, E2E-01 – E2E-23) and defects found | Chapter 4 (Testing and results) |
| [06-user-manual.md](06-user-manual.md) | Step-by-step guide for customers, vendors (including service providers) and administrators with 59 screenshots (including three in the dark theme), demonstration accounts, troubleshooting | Appendix (User manual) |
| [07-deployment.md](07-deployment.md) | Local installation, Flutterwave test-mode configuration with a webhook tunnel, payment simulator, running tests, rendering diagrams, production deployment to Vercel + Neon + Cloudinary, environment variable reference | Chapter 4 (Implementation: deployment); Appendix (Installation guide) |
| [diagrams/](diagrams/) | Every Mermaid diagram as a standalone `.mmd` file; rendered PNGs in `diagrams/png/` | Figures for all chapters |

A suggested mapping to a conventional five-chapter report:

| Chapter | Sections drawn from these documents |
|---|---|
| 1. Introduction | 01 §1.1 – §1.4 (background, problem statement, aim and objectives, scope and limitations) |
| 2. Literature review | Not covered here; 02 §2.4 (technology alternatives) can support the review of related technologies |
| 3. System analysis and design | 01 §1.5 – §1.9; 02 (all); 03 (all); 04 (all) |
| 4. Implementation and testing | 02 §2.4 – §2.6; 05 (all); 07 §7.1 – §7.5 |
| 5. Summary, conclusion and recommendations | 01 §1.4.2 (future work) and §1.4.3 (limitations); 05 §5.6.5 (defects found) |
| Appendices | 06 (user manual); 07 (installation guide, environment variables); 03 §3.3 (full data dictionary) |

---

## Figures

Each Mermaid block in the Markdown documents is preceded by a comment `<!-- diagram: <name> -->` and has identical content to `diagrams/<name>.mmd`. Rendered images are in `diagrams/png/<name>.png`.

| Figure | Diagram file | Description |
|---|---|---|
| 2.1 | `architecture-layers.mmd` | Layered architecture |
| 2.2 | `seq-page-render.mmd` | Page render with Partial Prerendering and streaming |
| 2.3 | `seq-server-action.mmd` | Server Action mutation lifecycle |
| 2.4 | `deployment-production.mmd` | Production deployment (Vercel, Neon, Cloudinary, Flutterwave) |
| 2.5 | `deployment-local.mmd` | Local development environment |
| 3.1 | `erd-overview.mmd` | Relationship overview (entities and cardinalities) |
| 3.2 | `erd-full.mmd` | Full ERD with all attributes |
| 3.3 | `erd-identity.mmd` | ERD view: users, authentication and vendors |
| 3.4 | `erd-catalogue.mmd` | ERD view: catalogue, cart and wishlist |
| 3.5 | `erd-orders.mmd` | ERD view: orders, payments and reviews |
| 3.6 | `erd-ledger.mmd` | ERD view: vendor ledger, payouts and settings |
| 3.7 | `erd-services.mmd` | ERD view: services, requests, messages and reviews |
| 4.1 | `uc-overview.mmd` | Use-case overview |
| 4.2 | `uc-customer.mmd` | Customer use cases |
| 4.3 | `uc-vendor.mmd` | Vendor use cases |
| 4.4 | `uc-admin.mmd` | Administrator use cases |
| 4.5 | `seq-checkout-payment.mmd` | Sequence: multi-vendor checkout and idempotent payment confirmation |
| 4.6 | `seq-vendor-onboarding.mmd` | Sequence: vendor onboarding with bank-account resolution and approval |
| 4.7 | `seq-fulfilment-earnings.mmd` | Sequence: fulfilment, delivery, earnings release and review |
| 4.8 | `seq-payout.mmd` | Sequence: payout request, approval, transfer webhook and rejection |
| 4.9 | `activity-checkout-payment.mmd` | Activity: order lifecycle part 1 (checkout and payment) |
| 4.10 | `activity-fulfilment-settlement.mmd` | Activity: order lifecycle part 2 (fulfilment and settlement) |
| 4.11 | `state-order.mmd` | State machine: Order |
| 4.12 | `state-vendor-order.mmd` | State machine: VendorOrder (shipment) |
| 4.13 | `state-payout.mmd` | State machine: Payout |
| 4.14 | `state-vendor-profile.mmd` | State machine: VendorProfile (store) |
| 4.15 | `state-product.mmd` | State machine: Product |
| 4.16 | `class-core.mmd` | Class diagram: transactional core services and domain |
| 4.17 | `class-management.mmd` | Class diagram: catalogue, onboarding and governance services |
| 4.18 | `seq-service-request.mmd` | Sequence: service request, quote, acceptance, completion and review |
| 4.19 | `state-service-request.mmd` | State machine: ServiceRequest |

To regenerate the PNG files run `pnpm docs:diagrams` (see [07-deployment.md §7.4](07-deployment.md#74-rendering-the-documentation-diagrams)). When a diagram is changed, update both the Markdown block and the matching `.mmd` file so that they stay identical.

The user-manual screenshots are in `screenshots/` (59 PNG files, 1440 × 900). They are produced by `tests/e2e/screenshots.spec.ts` (Playwright project `docs`); see [07-deployment.md §7.3](07-deployment.md#73-running-the-tests) to regenerate them.

---

## Conventions

- **Identifiers.** Functional requirements `FR-nn`, non-functional requirements `NFR-nn`, business rules `BR-nn` and test cases `TC-nn` are stable and cross-referenced between documents.
- **Money.** All amounts are stored as integer **kobo** (₦1 = 100 kobo) and rates as integer **basis points** (1 % = 100 bps). Amounts in the text are given in naira for readability.
- **Code references.** Paths are relative to the project root; "service" refers to `src/server/services/<name>.service.ts`, "action" to `src/server/actions/<name>.ts` and "domain" to `src/server/domain/<name>.ts`.
- **Style.** The documents describe the system in the third person ("the system", "Agatesedge").
