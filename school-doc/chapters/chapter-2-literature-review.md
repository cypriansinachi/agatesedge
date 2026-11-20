# CHAPTER TWO: LITERATURE REVIEW

<!-- Every source cited here is listed in the References at the end of Chapter Five.
     Before submission, obtain and skim each source you cite (library, Google Scholar, DOI links) so you can defend it at the oral defence. -->

## 2.1 Conceptual Review

### 2.1.1 Electronic commerce

Laudon and Traver (2021) define e-commerce as digitally enabled commercial transactions between and among organisations and individuals, carried out over the Internet, the web and mobile applications. Turban et al. (2018) describe it more broadly as the process of buying, selling, transferring or exchanging products, services or information through computer networks. Both definitions stress that e-commerce covers the whole transaction, not only the display of products.

E-commerce is commonly classified by the parties involved:

- **Business-to-consumer (B2C):** businesses sell to individual consumers (for example an online shop).
- **Business-to-business (B2B):** businesses sell to other businesses (for example a supplier portal for contractors).
- **Consumer-to-consumer (C2C):** individuals sell to each other, usually through a platform such as a classifieds website.

Chaffey (2015) distinguishes *sell-side* e-commerce (an organisation's own transactions with its customers) from *marketplace* e-commerce, where an intermediary hosts transactions between many sellers and buyers. The system developed in this project is a B2C marketplace. It can also serve B2B buyers such as electrical contractors who buy materials for projects.

### 2.1.2 Online marketplaces and multi-vendor platforms

Bakos (1998) identifies three functions of an electronic marketplace: **matching** buyers and sellers (product information, search and price discovery), **facilitating transactions** (logistics, payment and settlement), and providing **institutional infrastructure** (rules, trust and dispute handling). Wang and Archer (2007) review the literature on electronic marketplaces and classify them by who owns them (a buyer, a seller or a neutral third party) and by the relationships they support.

Marketplaces are **two-sided platforms**: they serve two distinct groups, buyers and sellers, and each group gains value from the size of the other (Rochet & Tirole, 2003). More vendors attract more customers, and more customers attract more vendors. Parker et al. (2016) note that the operator of such a platform does not need to own inventory. Its main tasks are to attract both sides, keep quality high through curation and rules, and take a fee on transactions. This matches the role Agatesedge plays in this project: it vets vendors, sets the rules and earns a commission on each sale.

### 2.1.3 Vendor management

In a marketplace, vendor management covers the whole relationship between the operator and its sellers:

1. **Onboarding and verification:** collecting business details and verifying the vendor's identity and bank account before the vendor can trade.
2. **Catalogue management:** creating product listings with accurate descriptions, specifications, images and prices, subject to the operator's moderation.
3. **Inventory management:** keeping stock levels accurate so that customers cannot buy items that are out of stock.
4. **Order fulfilment:** receiving orders, shipping them and recording delivery.
5. **Settlement:** calculating what each vendor has earned after commission, holding it until delivery, and paying it out.
6. **Performance management:** monitoring ratings, reviews and cancellations, and suspending vendors who break the rules.

Manual vendor management, through phone calls, spreadsheets and chat messages, becomes error-prone as the number of vendors grows. An integrated system gives the operator and each vendor the same, consistent view of every order and every naira.

### 2.1.4 Online payment and payment gateways

A payment gateway is a service that lets a website accept electronic payments without handling sensitive payment data itself. In Nigeria, gateways such as Flutterwave, Paystack and Interswitch support card payments, bank transfers and USSD codes, which together cover customers with and without bank cards. With a **hosted checkout**, the customer enters card details on the gateway's own page. The merchant's website never receives the card data, which greatly reduces the merchant's obligations under the Payment Card Industry Data Security Standard (PCI Security Standards Council, 2022).

The gateway reports each payment outcome in two ways: by redirecting the customer's browser back to the website, and by sending a **webhook** message from its server. Neither message should be trusted on its own, because a browser redirect can be edited by the user and a webhook can be forged. Secure integrations therefore verify every payment directly with the gateway's API before treating an order as paid (Flutterwave, n.d.).

### 2.1.5 Trust, escrow and reputation in online marketplaces

Trust is the central problem of online marketplaces, because buyers must pay strangers for goods they cannot inspect. Pavlou and Gefen (2004) show that **institution-based trust**, meaning a buyer's belief that effective third-party mechanisms protect the transaction, increases buyers' trust in the community of sellers and their willingness to transact. The mechanisms they study are feedback systems, escrow services and credit-card guarantees.

- **Escrow:** a trusted third party holds the buyer's payment and releases it to the seller only after the buyer receives the goods. Hu et al. (2004) analyse escrow services in online auctions and show that their value depends on the level of fraud risk relative to the cost of the service.
- **Reputation systems:** buyers rate sellers after each transaction, and the ratings are shown to future buyers (Resnick et al., 2000). Ba and Pavlou (2002) find that sellers with strong feedback records can charge higher prices, which shows that buyers value reputation information.

This project applies both mechanisms. Vendor earnings are held until delivery plus a hold period, which works like escrow. Only customers whose shipment has been delivered can review an item, which keeps ratings tied to real purchases.

### 2.1.6 Web application architecture and data management

Modern web applications usually follow a **layered architecture**, in which presentation, business logic and data access are separated so that each layer can change and be tested independently (Fowler, 2002; Sommerville, 2016). Business data is commonly stored in a **relational database**, based on the relational model proposed by Codd (1970). Relational databases offer *ACID transactions*: a group of changes is applied completely or not at all, even if many users act at the same time (Elmasri & Navathe, 2016). This property is essential for a marketplace, where one payment changes stock, order status, the vendor ledger and notifications together. Kleppmann (2017) describes the concurrency problems that arise when such operations run in parallel, such as two customers buying the last unit of stock, and the database techniques that prevent them.

Security is a further concern. The OWASP Top 10 lists the most critical web application security risks, including broken access control, injection and cryptographic failures (OWASP Foundation, 2021). In Nigeria, the Nigeria Data Protection Act 2023 sets legal obligations for organisations that process personal data, such as customers' names, phone numbers and addresses (Federal Republic of Nigeria, 2023).

## 2.2 Theoretical Framework

### 2.2.1 Technology Acceptance Model (TAM)

The Technology Acceptance Model (Davis, 1989) explains why people accept or reject an information system. It proposes that two beliefs determine a person's intention to use a system:

- **Perceived usefulness (PU):** the degree to which a person believes the system will improve their performance or outcomes.
- **Perceived ease of use (PEOU):** the degree to which a person believes using the system will be free of effort.

TAM has been extended for e-commerce by adding **trust** and **perceived risk**. Gefen et al. (2003) show that trust in an online vendor and the TAM beliefs together explain intention to buy online. Pavlou (2003) shows that trust and perceived risk directly affect consumers' intention to transact online. In Nigeria, Ayo et al. (2011) applied an extended TAM, adding task-technology fit, trust and risk, to study consumers' acceptance of B2C e-commerce.

TAM guides this project as follows:

| TAM construct | How the system addresses it |
|---|---|
| Perceived usefulness | One cart and one payment across several vendors; consistent technical specifications; order tracking per shipment; vendor dashboards and ledgers that replace manual records |
| Perceived ease of use | Familiar shopping flow (browse, add to cart, check out); responsive design for phones; clear messages and inline form errors; payment by card, transfer or USSD |
| Trust and perceived risk | Vetted vendors; verified-purchase reviews; payments verified with the gateway; vendor earnings held until delivery; secure hosted checkout so card details never reach the website |

### 2.2.2 Institution-based trust

The institution-based trust framework of Pavlou and Gefen (2004), discussed in Section 2.1.5, complements TAM. It explains how a marketplace operator can create trust in sellers whom buyers do not know, through mechanisms the operator controls. In this project, Agatesedge provides these mechanisms: vendor approval and suspension, product moderation, held settlement and verified reviews.

### 2.2.3 Information systems success

The DeLone and McLean (2003) model evaluates an information system through its **system quality**, **information quality** and **service quality**, which affect use, user satisfaction and the net benefits to the organisation. The model provides the criteria used to evaluate the system in Chapter Five: whether the system works reliably and securely (system quality), whether dashboards and ledgers give accurate figures (information quality), and whether the system delivers benefits to Agatesedge, its vendors and customers (net benefits).

## 2.3 Review of Existing Systems

### 2.3.1 Jumia

Jumia was founded in Lagos in 2012 and became one of Africa's largest e-commerce platforms; it listed on the New York Stock Exchange in 2019. It operates as a general marketplace in which third-party sellers and Jumia's own retail operation sell across many categories, with its own logistics service and payment service (JumiaPay).

- **Strengths:** large customer base, nationwide logistics, buyer protection and returns, strong brand recognition.
- **Weaknesses for Agatesedge's needs:** sellers trade under Jumia's rules and fees, with no control over the customer relationship. As a general store it does not specialise in technical products. It cannot serve as Agatesedge's own platform, because Agatesedge would be one seller among thousands rather than the operator.

### 2.3.2 Konga

Konga was founded in 2012 and acquired by the Zinox Group in 2018. It combines a marketplace for third-party sellers with its own retail stock, logistics and payment services.

- **Strengths:** established marketplace, mix of online and physical retail, integrated payment.
- **Weaknesses for Agatesedge's needs:** the same as for Jumia. It is a general-purpose platform owned by a third party, so a specialist operator cannot set its own vendor rules, commission or catalogue structure.

### 2.3.3 Jiji

Jiji, founded in 2014, is a classifieds website. Sellers post adverts, and buyers contact them directly by phone or chat to agree on price, payment and delivery.

- **Strengths:** free or low-cost listings, very wide reach, popular for both new and used electronics.
- **Weaknesses:** no integrated checkout, payment or order tracking. The platform does not hold payments, so buyers bear the full risk of fraud and must meet sellers or pay in advance. It provides no inventory or settlement tools for vendors.

### 2.3.4 Social commerce (WhatsApp, Instagram and Facebook)

Many electrical and electronics traders, possibly including Agatesedge's partner suppliers, sell through WhatsApp Business catalogues, Instagram pages and Facebook groups.

- **Strengths:** no cost, already familiar to customers, direct personal contact.
- **Weaknesses:** no shopping cart across sellers, no integrated payment, no buyer protection, no inventory or order records, and no way for an operator to vet sellers or settle payments to them.

### 2.3.5 Comparison of existing systems

| Feature | Jumia / Konga | Jiji | Social commerce | Proposed system (Agatesedge) |
|---|---|---|---|---|
| Operated by Agatesedge with its own rules and commission | No | No | No | **Yes** |
| One cart and one payment across several vendors | Yes | No | No | **Yes** |
| Online payment verified by the platform | Yes | No | No | **Yes** |
| Seller payment held until delivery | Partly (platform policies) | No | No | **Yes**, delivery plus a configurable hold period |
| Vendor vetting with bank-account verification | Yes | Limited | No | **Yes** |
| Structured technical specifications per category | Partly | Limited | No | **Yes**, templates per category |
| Vendor dashboard, inventory and earnings ledger | Yes, for that platform only | No | No | **Yes** |
| Audit log of administrative actions | Internal | Internal | No | **Yes** |

## 2.4 Review of Related Works

| S/N | Author (Year) | Focus and method | Findings | Relevance and gap |
|---|---|---|---|---|
| 1 | Davis (1989) | Developed and validated scales for perceived usefulness and perceived ease of use | Both beliefs predict intention to use a system; usefulness has the stronger effect | Theoretical base for this study. Does not address online payment risk or trust. |
| 2 | Gefen, Karahanna and Straub (2003) | Survey of online shoppers; integrated trust into TAM | Trust in the online vendor and the TAM beliefs together explain intention to buy online | Shows that trust must be designed into an e-commerce system. Studies a single vendor, not a multi-vendor marketplace. |
| 3 | Pavlou (2003) | Two studies of online consumers; added trust and perceived risk to TAM | Trust and perceived risk directly affect intention to transact online | Supports the security and payment-protection features of this project. Does not propose a system design. |
| 4 | Ba and Pavlou (2002) | Online experiment and auction data on seller feedback ratings | Sellers with good feedback can charge price premiums | Supports verified-purchase reviews. Feedback alone does not protect payment. |
| 5 | Pavlou and Gefen (2004) | Survey of 274 buyers in an online auction marketplace | Feedback mechanisms, escrow and credit-card guarantees build trust in the community of sellers | Directly supports held settlement and vendor vetting. Studied an auction market outside Nigeria. |
| 6 | Hu, Lin, Whinston and Zhang (2004) | Analytical model of escrow services in online auctions | The viability of escrow depends on fraud risk relative to the cost of the service | Supports holding vendor earnings until delivery. No implementation for a Nigerian marketplace. |
| 7 | Grandon and Pearson (2004) | Survey of small and medium businesses in the USA | Perceived strategic value, organisational readiness and external pressure distinguish adopters of e-commerce from non-adopters | Explains SME adoption decisions. Developed-country context. |
| 8 | Molla and Licker (2005) | Developed and tested an e-commerce adoption model with businesses in South Africa | Both organisational readiness and the external environment (e-readiness) affect adoption in developing countries | Relevant to Nigerian SMEs. Explains adoption but does not provide a system. |
| 9 | Lawrence and Tar (2010) | Review of barriers to e-commerce in developing countries | Barriers include poor infrastructure, weak payment systems, lack of trust, and cultural and legal factors | Identifies the trust and payment barriers this project targets. No solution built. |
| 10 | Ayo, Adewoye and Oni (2011) | Survey of Nigerian consumers using an extended TAM (task-technology fit, trust, risk) | Task-technology fit, ease of use and usefulness significantly influence intention; security and trust are major concerns | Nigerian evidence that ease of use and trust matter. No marketplace design. |
| 11 | Apulu and Latham (2011) | Case study of 25 Nigerian SMEs | Identified the factors that drive ICT adoption among Nigerian SMEs | Shows that Nigerian SMEs adopt ICT when it brings clear business benefits. Does not cover multi-vendor e-commerce. |
| 12 | Chiejina and Olamide (2014) | Study of the pay-on-delivery option in Nigerian e-commerce | Examined the importance of pay-on-delivery to the growth of Nigerian e-commerce | Shows why payment trust matters in Nigeria. Held settlement offers buyer protection while still taking payment online. |

The reviewed studies agree on three points. First, usefulness and ease of use drive the acceptance of e-commerce systems (Davis, 1989; Ayo et al., 2011). Second, trust and perceived risk are decisive, particularly in developing countries where payment systems and legal protection are weaker (Pavlou, 2003; Lawrence & Tar, 2010). Third, marketplaces can create trust through institutional mechanisms such as escrow, vetting and verified feedback (Pavlou & Gefen, 2004; Hu et al., 2004). However, most of these studies explain adoption or test models; they do not design and build a working system.

## 2.5 Summary and Research Gap

This chapter has reviewed the concepts of e-commerce, online marketplaces, vendor management, payment gateways and trust mechanisms, together with the theories of technology acceptance, institution-based trust and information systems success. It has also reviewed existing platforms and related studies.

The review reveals the following gap. The literature establishes *why* trust mechanisms and ease of use matter, but rarely shows *how* to build them into a working system for a Nigerian SME. Existing Nigerian platforms are general-purpose marketplaces owned by large companies (Jumia, Konga), classified-advertisement sites that do not handle payment (Jiji), or informal social-media channels. None of them allows a specialist local firm such as Agatesedge to operate its own marketplace for electrical and electronic products with:

- one checkout across several vendors with payments verified on the server;
- vendor earnings held until delivery, as an escrow-like buyer protection;
- vendor onboarding with bank-account verification, and product moderation;
- a vendor back office with inventory, order queue, earnings ledger and payouts; and
- an auditable administration console.

This project fills that gap by designing and implementing such a system for Agatesedge Electrical & Construction Engineering, as described in Chapters Three and Four.
