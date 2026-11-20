# CHAPTER FIVE: SUMMARY, CONCLUSION AND RECOMMENDATIONS

## 5.1 Summary of the Work

This project set out to design and implement an integrated web-based e-commerce marketplace and vendor management system for Agatesedge Electrical & Construction Engineering, a Nigerian SME in the electrical and electronics trade.

Chapter One described the problems of the current way of selling. Supply is fragmented across many sellers, buyers distrust paying online, vendor records are kept by hand, settlement with suppliers is difficult, and there are no tools to govern sellers. Chapter Two reviewed the concepts of e-commerce, online marketplaces, vendor management and payment gateways, and the theories of technology acceptance and institution-based trust. It also reviewed Jumia, Konga, Jiji, social commerce and related studies, and identified the gap: a specialist local firm has no platform of its own that combines a multi-vendor checkout, held settlement, vendor tools and governance. Chapter Three adopted an Agile, iterative methodology, analysed the existing system, and specified 51 functional and 20 non-functional requirements together with the business rules of the marketplace. Chapter Four presented the layered architecture, the 24-table database, the UML models and the user interface, then the implementation, the testing and the deployment.

The result is a working system with three portals: a **storefront** for customers, a **Vendor Center** for sellers and an **administration console** for Agatesedge. A customer can buy from several vendors in one checkout and one payment. Each payment is verified with Flutterwave and applied exactly once. Each vendor's earnings are held until delivery plus a hold period and then paid out to a verified bank account. Agatesedge can vet vendors, moderate products, intervene in orders, process payouts and review an audit trail of every administrative action. The system passed 110 unit tests, 80 integration tests and 17 end-to-end tests, and has been deployed on Vercel with a Neon PostgreSQL database.

## 5.2 Achievement of Objectives

**Table 5.1: Evaluation of the objectives**

| Objective (Section 1.4) | How it was achieved | Evidence |
|---|---|---|
| 1. Analyse and specify requirements | Requirements were gathered from Agatesedge and from a review of existing platforms, and specified as 51 functional requirements, 20 non-functional requirements and 10 business rules. | Sections 3.4 – 3.6 |
| 2. Design the architecture and database | A layered architecture and a 24-table database in Third Normal Form were designed, including order splitting by vendor, an append-only vendor ledger and an audit log. | Sections 4.1 – 4.3 |
| 3. Implement the customer storefront | Category browsing, search, filters, product pages with specification tables, cart, wishlist, address book, multi-vendor checkout, order tracking and verified reviews. | Section 4.4; tests E2E-09 – E2E-11 |
| 4. Integrate an online payment gateway | Flutterwave hosted checkout (card, transfer, USSD) with server-side verification of every payment, authenticated webhooks and confirmation applied exactly once; a payment simulator for demonstrations. | Section 4.5.3; tests IT-04 – IT-19 |
| 5. Implement the vendor back office | Application with bank-account verification, dashboard, product and inventory management, order queue, shipping, earnings ledger with hold period, payout requests and review replies. | Figures 4.13 – 4.16; tests E2E-12 – E2E-14, IT-20 – IT-31 |
| 6. Implement the administration console | Vendor approval and suspension, product moderation, categories and brands, order intervention and refunds, payouts, users and bans, settings and audit log. | Figures 4.17 – 4.19; tests E2E-05 – E2E-08 |
| 7. Enforce security controls | Hashed passwords, secure session cookies, role and ownership checks on the server, input validation, payment verification, protection against concurrent operations and exact money arithmetic. | Section 4.1.3; tests IT-04, IT-15, IT-16, IT-26 |
| 8. Test and deploy the system | 190 unit and integration tests, 17 end-to-end tests and a fresh-install launch test all pass; the system is deployed on Vercel. | Sections 4.6 and 4.7 |

In terms of the DeLone and McLean (2003) model introduced in Section 2.2.3:

- **System quality** is shown by the passing test suites, including the tests of concurrent use.
- **Information quality** is shown by ledgers that always reconcile, because money is held as exact whole kobo and balances are calculated from an append-only record.
- **Net benefits** to Agatesedge, its vendors and customers are those set out in Section 1.5. Measuring them in practice requires operating the system with real users over time.

## 5.3 Challenges Encountered

1. **Payment reliability.** Flutterwave reports each payment both through the customer's browser and through a webhook, and either can arrive first, twice, or not at all. Designing a confirmation process that is safe in every case required verifying every payment with Flutterwave and making confirmation idempotent, so that it has the same effect however many times it runs.
2. **Simultaneous operations.** Several defects only appear when two actions happen at the same moment: two customers buying the last unit, two payout requests for the same balance, or a customer cancelling an order while it is being paid. The most serious of these, the cancel-while-paying race (defect D-01), was only found by an automated integration test. This showed the value of testing against a real database.
3. **Money precision and limits.** Storing money as whole kobo removed rounding errors, but the 32-bit database columns overflow above about ₦21.47 million. A single-amount limit of ₦20,000,000 had to be introduced (defect D-03).
4. **Serverless hosting constraints.** Serverless functions cannot keep uploaded files on disk and limit the size of requests. Uploads had to be moved to object storage (Vercel Blob), and images are now compressed in the browser before upload.
5. **Payment test environment.** Some Flutterwave features, such as transfers to vendors, may not be available on a test account. A manual "mark as paid" option and a full payment simulator were added so that every flow could still be demonstrated.
6. **Mobile layout.** An automated check of 247 pages at phone width found pages that scrolled sideways (defect D-10). Many layout grids had to be adjusted.
7. **Time.** The project had to fit within one semester, so some useful features, such as product variants, coupons and a returns process, were left for future work.

<!-- [CONFIRM] Add any challenges you met in working with Agatesedge (for example availability of staff, getting the acceptance letter, gathering product information). -->

## 5.4 Conclusion

The project has achieved its aim. It has produced a functional, secure and deployed multi-vendor marketplace that Agatesedge can operate as its own online sales channel and supplier-management platform.

The work shows that the trust mechanisms identified in the literature can be built into a practical system for a Nigerian SME (Pavlou & Gefen, 2004; Hu et al., 2004). Payment is verified rather than assumed. Vendor earnings are held until delivery, which works like escrow. Vendors are vetted with bank-account verification, and only verified buyers can leave reviews. These mechanisms address the trust and payment barriers to e-commerce adoption reported in Nigerian and developing-country studies (Ayo et al., 2011; Lawrence & Tar, 2010).

The project also shows that correctness under concurrent use and exact money handling are not optional extras in a marketplace. They require explicit design in the database and thorough automated testing.

## 5.5 Recommendations

### 5.5.1 Recommendations to Agatesedge

1. **Switch to live payments carefully.** Before taking real orders, obtain live Flutterwave keys on Agatesedge's own merchant account. Confirm with Flutterwave, and with legal counsel, that collecting payments on behalf of vendors and paying them later is allowed under Agatesedge's arrangement, or use Flutterwave's split-payment (subaccount) feature instead.
2. **Run user acceptance testing with staff and two or three trusted suppliers** before opening the platform to the public, using the acceptance test cases in Appendix E.
3. **Comply with the Nigeria Data Protection Act 2023.** Publish a privacy policy and terms of use, and protect customers' personal data.
4. **Replace demonstration content** with Agatesedge's own product photography, descriptions and branding.
5. **Train administrators** on vendor approval, product moderation, refunds and payouts, using the user manual in Appendix C.
6. **Enable database backups** (point-in-time restore on Neon), because orders and ledgers are financial records.
7. **Agree ownership of the software in writing.** Section 8.0 of the PRJ 497 guideline asks for a simple agreement on intellectual property between the student and the host organisation.

### 5.5.2 Recommendations for future work

1. Email verification and password reset for user accounts.
2. Automated refunds through the Flutterwave API, and a formal returns and disputes process.
3. Product variants (for example, one listing in several capacities or colours) and discount coupons.
4. Live shipping quotes and tracking through integration with logistics companies.
5. Messaging between buyers and sellers.
6. Native Android and iOS apps that use the same services.
7. Moving the money columns to 64-bit integers to remove the ₦20,000,000 single-amount limit.
8. Relevance-ranked search that tolerates spelling mistakes.

---

## References

<!-- APA 7th edition. Before submission, check each entry against the original source.
     [CONFIRM] the page range of Chiejina and Olamide (2014) and the exact title of the SMEDAN/NBS survey report. -->

Apulu, I., & Latham, A. (2011). Drivers for information and communication technology adoption: A case study of Nigerian small and medium sized enterprises. *International Journal of Business and Management, 6*(5), 51–60. https://doi.org/10.5539/ijbm.v6n5p51

Ayo, C. K., Adewoye, J. O., & Oni, A. A. (2011). Business-to-consumer e-commerce in Nigeria: Prospects and challenges. *African Journal of Business Management, 5*(13), 5109–5117. https://doi.org/10.5897/AJBM10.822

Ba, S., & Pavlou, P. A. (2002). Evidence of the effect of trust building technology in electronic markets: Price premiums and buyer behavior. *MIS Quarterly, 26*(3), 243–268.

Bakos, Y. (1998). The emerging role of electronic marketplaces on the Internet. *Communications of the ACM, 41*(8), 35–42.

Beck, K., Beedle, M., van Bennekum, A., Cockburn, A., Cunningham, W., Fowler, M., Grenning, J., Highsmith, J., Hunt, A., Jeffries, R., Kern, J., Marick, B., Martin, R. C., Mellor, S., Schwaber, K., Sutherland, J., & Thomas, D. (2001). *Manifesto for Agile software development*. https://agilemanifesto.org

Booch, G., Rumbaugh, J., & Jacobson, I. (2005). *The unified modeling language user guide* (2nd ed.). Addison-Wesley.

Chaffey, D. (2015). *Digital business and e-commerce management* (6th ed.). Pearson.

Chen, P. P.-S. (1976). The entity-relationship model: Toward a unified view of data. *ACM Transactions on Database Systems, 1*(1), 9–36.

Chiejina, C., & Olamide, S. E. (2014). Investigating the significance of the "pay on delivery" option in the emerging prosperity of the Nigerian e-commerce sector. *Journal of Marketing and Management, 5*(1), 120–135.

Codd, E. F. (1970). A relational model of data for large shared data banks. *Communications of the ACM, 13*(6), 377–387.

Cohn, M. (2009). *Succeeding with Agile: Software development using Scrum*. Addison-Wesley.

Davis, F. D. (1989). Perceived usefulness, perceived ease of use, and user acceptance of information technology. *MIS Quarterly, 13*(3), 319–340.

DeLone, W. H., & McLean, E. R. (2003). The DeLone and McLean model of information systems success: A ten-year update. *Journal of Management Information Systems, 19*(4), 9–30.

Elmasri, R., & Navathe, S. B. (2016). *Fundamentals of database systems* (7th ed.). Pearson.

Federal Republic of Nigeria. (2023). *Nigeria Data Protection Act, 2023*.

Flutterwave. (n.d.). *Flutterwave developer documentation*. Retrieved November 20, 2026, from https://developer.flutterwave.com/docs

Fowler, M. (2002). *Patterns of enterprise application architecture*. Addison-Wesley.

Gamma, E., Helm, R., Johnson, R., & Vlissides, J. (1994). *Design patterns: Elements of reusable object-oriented software*. Addison-Wesley.

Gefen, D., Karahanna, E., & Straub, D. W. (2003). Trust and TAM in online shopping: An integrated model. *MIS Quarterly, 27*(1), 51–90.

Grandon, E. E., & Pearson, J. M. (2004). Electronic commerce adoption: An empirical study of small and medium US businesses. *Information & Management, 42*(1), 197–216.

Hu, X., Lin, Z., Whinston, A. B., & Zhang, H. (2004). Hope or hype: On the viability of escrow services as trusted third parties in online auction environments. *Information Systems Research, 15*(3), 236–249.

Kleppmann, M. (2017). *Designing data-intensive applications*. O'Reilly Media.

Laudon, K. C., & Traver, C. G. (2021). *E-commerce 2021–2022: Business, technology, society* (16th ed.). Pearson.

Lawrence, J. E., & Tar, U. A. (2010). Barriers to ecommerce in developing countries. *Information, Society and Justice, 3*(1), 23–35.

Molla, A., & Licker, P. S. (2005). eCommerce adoption in developing countries: A model and instrument. *Information & Management, 42*(6), 877–899.

Nielsen, J. (1993). *Usability engineering*. Academic Press.

Nigerian Communications Commission. (2026). *Industry statistics: Internet subscribers*. https://ncc.gov.ng

OWASP Foundation. (2021). *OWASP Top 10:2021*. https://owasp.org/Top10/

Parker, G. G., Van Alstyne, M. W., & Choudary, S. P. (2016). *Platform revolution: How networked markets are transforming the economy and how to make them work for you*. W. W. Norton.

Pavlou, P. A. (2003). Consumer acceptance of electronic commerce: Integrating trust and risk with the technology acceptance model. *International Journal of Electronic Commerce, 7*(3), 101–134.

Pavlou, P. A., & Gefen, D. (2004). Building effective online marketplaces with institution-based trust. *Information Systems Research, 15*(1), 37–59. https://doi.org/10.1287/isre.1040.0015

PCI Security Standards Council. (2022). *Payment Card Industry Data Security Standard: Requirements and testing procedures* (Version 4.0).

Resnick, P., Kuwabara, K., Zeckhauser, R., & Friedman, E. (2000). Reputation systems. *Communications of the ACM, 43*(12), 45–48.

Rochet, J.-C., & Tirole, J. (2003). Platform competition in two-sided markets. *Journal of the European Economic Association, 1*(4), 990–1029.

Royce, W. W. (1970). Managing the development of large software systems. In *Proceedings of IEEE WESCON* (pp. 1–9).

Schwaber, K., & Sutherland, J. (2020). *The Scrum guide*. https://scrumguides.org

Small and Medium Enterprises Development Agency of Nigeria & National Bureau of Statistics. (2021). *MSME survey report 2021*. SMEDAN.

Sommerville, I. (2016). *Software engineering* (10th ed.). Pearson.

Turban, E., Outland, J., King, D., Lee, J. K., Liang, T.-P., & Turban, D. C. (2018). *Electronic commerce 2018: A managerial and social networks perspective* (9th ed.). Springer.

Wang, S., & Archer, N. (2007). Electronic marketplace definition and classification: Literature review and clarifications. *Enterprise Information Systems, 1*(1), 89–112.

---

## Appendices

**Appendix A: Project acceptance letter.** Signed letter of acceptance from Agatesedge Electrical & Construction Engineering. **[CONFIRM: attach the signed letter]**

**Appendix B: Selected source code.** Key modules: payment confirmation (`src/server/services/payment.service.ts`), order and stock handling (`src/server/services/order.service.ts`), payouts (`src/server/services/payout.service.ts`), money arithmetic (`src/lib/money.ts`) and the shipment state machine (`src/server/domain/order-state.ts`). The full source code is on GitHub (Table 4.9).

**Appendix C: User manual.** Step-by-step guide for customers, vendors and administrators, with screenshots (`docs/06-user-manual.md`).

**Appendix D: Installation and deployment guide.** Local setup, payment configuration and production deployment (`docs/07-deployment.md`).

**Appendix E: Test cases.** Acceptance test cases TC-01 to TC-74, the mapping from requirements to tests, and detailed automated test results (`docs/05-testing.md`).
