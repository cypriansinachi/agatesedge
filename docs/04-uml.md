# 4. UML Design Models

This document presents the behavioural and structural UML models of Agatesedge: use-case diagrams, selected use-case descriptions, sequence diagrams for the four most important flows, a two-part activity diagram of the order lifecycle, state-machine diagrams for every entity with a lifecycle, class diagrams of the service and domain layers, and the sequence and state models of the services module (§4.6). All models were derived from the implemented code; the source file for each model is named in its caption.

Mermaid has no native use-case diagram type, so use-case diagrams are drawn as flowcharts: actors are rectangles marked «actor» or «external system» outside the system boundary, use cases are rounded (stadium) nodes inside the boundary, solid lines are associations, and dashed arrows labelled «include» or «extend» are the usual UML dependencies.

---

## 4.1 Use-Case Diagrams

### 4.1.1 System overview

<!-- diagram: uc-overview -->
```mermaid
flowchart LR
  Customer["«actor»<br/>Customer"]
  Vendor["«actor»<br/>Vendor"]

  subgraph VM["Agatesedge system boundary"]
    direction TB
    subgraph Shop["Shopping"]
      direction TB
      U1(["Browse, search and filter catalogue"])
      U2(["Manage cart, wishlist and addresses"])
      U3(["Check out and pay"])
      U4(["Track orders and confirm delivery"])
      U5(["Review purchased items"])
      U6(["Apply to sell"])
    end
    subgraph Sell["Selling"]
      direction TB
      U7(["Manage products and inventory"])
      U8(["Fulfil shipments"])
      U9(["View earnings and request payouts"])
    end
    subgraph Govern["Administration"]
      direction TB
      U10(["Govern vendors, products and reviews"])
      U11(["Manage categories and brands"])
      U12(["Oversee orders and refunds"])
      U13(["Process payouts"])
      U14(["Manage users, settings and audit log"])
    end
    subgraph Serv["Services"]
      direction TB
      U15(["Find an engineer and request a service"])
      U16(["Agree a quote, message and review the job"])
      U17(["Offer services and answer requests"])
      U18(["Suspend services and oversee requests"])
    end
  end

  Admin["«actor»<br/>Administrator"]
  FLW["«external system»<br/>Flutterwave"]

  Customer --- U1
  Customer --- U2
  Customer --- U3
  Customer --- U4
  Customer --- U5
  Customer --- U6
  Vendor --- U7
  Vendor --- U8
  Vendor --- U9
  Customer --- U15
  Customer --- U16
  Vendor --- U17
  U18 --- Admin
  U10 --- Admin
  U11 --- Admin
  U12 --- Admin
  U13 --- Admin
  U14 --- Admin
  U3 --- FLW
  U6 --- FLW
  U13 --- FLW
```

*Figure 4.1 – Use-case overview. A vendor is also a registered user and can therefore perform all customer use cases (except buying their own products or requesting their own services). A service provider is a vendor whose store lists services.*

### 4.1.2 Customer use cases

<!-- diagram: uc-customer -->
```mermaid
flowchart LR
  Guest["«actor»<br/>Guest"]
  Customer["«actor»<br/>Customer"]

  subgraph VM["Agatesedge: customer use cases"]
    direction TB
    C1(["Browse categories and home rails"])
    C2(["Search products by keyword"])
    C3(["Filter, sort and paginate results"])
    C4(["View product details, specs and reviews"])
    C5(["View vendor storefront"])
    C6(["Register and sign in"])
    C7(["Manage cart"])
    C8(["Manage wishlist"])
    C9(["Manage address book"])
    C10(["Check out multi-vendor order"])
    C11(["Pay online"])
    C12(["Retry payment or cancel unpaid order"])
    C13(["Track shipments"])
    C14(["Confirm delivery"])
    C15(["Review delivered item"])
    C16(["Read notifications"])
    C17(["Update profile"])
    C18(["Choose light, dark or system theme"])
    C19(["Browse and filter services"])
    C20(["Request a service"])
    C21(["Message the provider"])
    C22(["Accept quote or cancel request"])
    C23(["Review completed job"])
  end

  FLW["«external system»<br/>Flutterwave"]

  Guest --- C1
  Guest --- C2
  Guest --- C3
  Guest --- C4
  Guest --- C5
  Guest --- C6
  Customer --- C1
  Customer --- C4
  Customer --- C7
  Customer --- C8
  Customer --- C9
  Customer --- C10
  Customer --- C12
  Customer --- C13
  Customer --- C14
  Customer --- C15
  Customer --- C16
  Customer --- C17
  Guest --- C18
  Customer --- C18
  Guest --- C19
  Customer --- C19
  Customer --- C20
  Customer --- C22
  Customer --- C23
  C21 -.->|«extend»| C20
  C10 -.->|«include»| C11
  C12 -.->|«extend»| C11
  C3 -.->|«extend»| C2
  C11 --- FLW
```

*Figure 4.2 – Customer use cases. A Customer is a Guest who has signed in and inherits every Guest use case.*

### 4.1.3 Vendor use cases

<!-- diagram: uc-vendor -->
```mermaid
flowchart LR
  Applicant["«actor»<br/>Vendor applicant"]
  Vendor["«actor»<br/>Vendor"]

  subgraph VM["Agatesedge: vendor use cases"]
    direction TB
    V1(["Apply to sell"])
    V2(["Verify bank account"])
    V3(["View application status"])
    V4(["Re-apply after rejection"])
    V5(["View sales dashboard"])
    V6(["Create or edit product"])
    V7(["Fill category specifications"])
    V8(["Upload product images"])
    V9(["Submit product for review"])
    V10(["Archive or delete product"])
    V11(["Update stock levels"])
    V12(["Process order queue"])
    V13(["Ship shipment"])
    V14(["Mark shipment delivered"])
    V15(["Cancel shipment"])
    V16(["View earnings ledger"])
    V17(["Request payout"])
    V18(["Reply to reviews"])
    V19(["Update store settings"])
    V20(["Change payout bank account"])
    V21(["Search, filter and sort tables"])
    V22(["Export table to CSV"])
    V23(["Create, pause or delete service"])
    V24(["Answer service requests"])
    V25(["Send or revise quote"])
    V26(["Decline or cancel request"])
    V27(["Mark job completed"])
    V28(["Message customer"])
  end

  FLW["«external system»<br/>Flutterwave"]

  Applicant --- V1
  Applicant --- V3
  Applicant --- V4
  Vendor --- V5
  Vendor --- V6
  Vendor --- V9
  Vendor --- V10
  Vendor --- V11
  Vendor --- V12
  Vendor --- V16
  Vendor --- V17
  Vendor --- V18
  Vendor --- V19
  Vendor --- V20
  Vendor --- V21
  Vendor --- V23
  Vendor --- V24
  V24 -.->|«extend»| V25
  V24 -.->|«extend»| V26
  V24 -.->|«extend»| V27
  V24 -.->|«extend»| V28
  V22 -.->|«extend»| V21
  V1 -.->|«include»| V2
  V4 -.->|«extend»| V1
  V20 -.->|«include»| V2
  V6 -.->|«include»| V7
  V6 -.->|«include»| V8
  V12 -.->|«extend»| V13
  V12 -.->|«extend»| V14
  V12 -.->|«extend»| V15
  V2 --- FLW
```

*Figure 4.3 – Vendor use cases.*

### 4.1.4 Administrator use cases

<!-- diagram: uc-admin -->
```mermaid
flowchart LR
  Admin["«actor»<br/>Administrator"]

  subgraph VM["Agatesedge: administrator use cases"]
    direction TB
    A1(["View platform dashboard"])
    A2(["Approve or reject vendor application"])
    A3(["Suspend or reinstate vendor"])
    A4(["Set vendor commission rate"])
    A5(["Moderate products"])
    A6(["Feature products"])
    A7(["Manage categories and spec templates"])
    A8(["Manage brands"])
    A9(["Search and inspect orders"])
    A10(["Cancel shipment"])
    A11(["Record refund"])
    A12(["Re-verify payment"])
    A13(["Approve payout"])
    A14(["Initiate bank transfer"])
    A15(["Reject payout"])
    A16(["Manage users and roles"])
    A17(["Ban or unban user"])
    A18(["Moderate reviews"])
    A19(["Configure platform settings"])
    A20(["Browse audit log"])
    A21(["Search, filter and sort tables"])
    A22(["Export table to CSV"])
    A23(["Suspend or reinstate service"])
    A24(["View service requests"])
  end

  FLW["«external system»<br/>Flutterwave"]

  Admin --- A1
  Admin --- A2
  Admin --- A3
  Admin --- A4
  Admin --- A5
  Admin --- A6
  Admin --- A7
  Admin --- A8
  Admin --- A9
  Admin --- A13
  Admin --- A15
  Admin --- A16
  Admin --- A18
  Admin --- A19
  Admin --- A20
  Admin --- A21
  Admin --- A23
  Admin --- A24
  A22 -.->|«extend»| A21
  A9 -.->|«extend»| A10
  A9 -.->|«extend»| A11
  A9 -.->|«extend»| A12
  A13 -.->|«extend»| A14
  A16 -.->|«extend»| A17
  A12 --- FLW
  A14 --- FLW
```

*Figure 4.4 – Administrator use cases. «extend» marks optional behaviour started from the base use case; for example, an approval becomes a bank transfer only when the administrator chooses that method.*

### 4.1.5 Selected use-case descriptions

**UC-C10 Check out multi-vendor order (includes Pay online)**

| Field | Description |
|---|---|
| Primary actor | Customer |
| Secondary actor | Flutterwave |
| Preconditions | Customer is signed in; the cart contains at least one item and has no availability issues; the customer has at least one address. |
| Trigger | Customer clicks *Place order* on the checkout page. |
| Main success scenario | 1. System validates the selected address belongs to the customer. 2. System groups cart lines by vendor and computes per-vendor subtotal, shipping and commission. 3. System creates the order (`PENDING_PAYMENT`) with one shipment per vendor (`AWAITING_PAYMENT`) and item snapshots. 4. System re-checks availability, creates a payment record with a unique reference and obtains a hosted checkout link. 5. Customer pays on the Flutterwave page. 6. System verifies the transaction with Flutterwave, reserves stock, marks shipments `PROCESSING`, posts held ledger entries, clears purchased items from the cart and notifies the customer and vendors. 7. Customer sees the payment result page. |
| Alternative flows | 4a. A product became unavailable: checkout stops with a message; the order stays unpaid. 5a. Customer abandons or cancels payment: the order stays `PENDING_PAYMENT` and can be retried or cancelled. 6a. Verification fails or amount/currency mismatch: payment `FAILED`, order `PAYMENT_FAILED`; customer may retry. 6b. Duplicate confirmation (webhook after redirect): ignored. 6c. A shipment's stock ran out: that shipment is cancelled and flagged for refund; the rest of the order proceeds. |
| Postconditions | Order `PAID` (or `CANCELLED` if nothing could be fulfilled); stock decremented; vendor ledgers credited and held. |
| Requirements | FR-10, FR-11, FR-39 – FR-43 |

**UC-A2 Approve or reject vendor application**

| Field | Description |
|---|---|
| Primary actor | Administrator |
| Preconditions | A vendor profile exists in `PENDING` (or `SUSPENDED` for reinstatement). |
| Main success scenario | 1. Administrator opens the application and reviews store, contact, CAC and verified bank details. 2. Administrator approves. 3. System sets the store `APPROVED`, records `approvedAt`, grants the user the `vendor` role, writes an audit entry, notifies the applicant in-app and by email, and refreshes the product cache. |
| Alternative flows | 2a. Administrator rejects with a reason (at least 5 characters): store `REJECTED`, applicant notified and may re-apply. 2b. Status changed concurrently or not allowed: the system reports the conflict. |
| Postconditions | Applicant can access the Vendor Center and list products. |
| Requirements | FR-17, FR-18, FR-30, FR-38 |

**UC-V17 Request payout**

| Field | Description |
|---|---|
| Primary actor | Vendor |
| Secondary actors | Administrator, Flutterwave |
| Preconditions | Store is `APPROVED`; available balance at least the minimum payout. |
| Main success scenario | 1. Vendor enters an amount. 2. System locks the vendor's wallet, recomputes the available balance, validates the amount, creates a `REQUESTED` payout with a snapshot of the bank account and writes a `PAYOUT_DEBIT` that reserves the funds. 3. Administrators are notified. 4. Administrator approves; the system initiates a transfer (or records a manual payment). 5. On success the payout becomes `PAID` and the vendor is notified. |
| Alternative flows | 2a. Amount below the minimum or above the available balance: request refused. 4a. Administrator rejects: payout `REJECTED`, funds returned by `PAYOUT_REVERSAL`. 5a. Transfer fails: payout `FAILED`, funds returned. |
| Postconditions | Vendor's available balance reduced by the paid amount. |
| Requirements | FR-26, FR-34, FR-44 |

**UC-C20 Request a service (extended by Message the provider)**

| Field | Description |
|---|---|
| Primary actor | Customer |
| Secondary actor | Service provider (vendor) |
| Preconditions | Customer is signed in; the service is `ACTIVE` and its store `APPROVED`; the customer does not own the service. |
| Trigger | Customer clicks *Send request* on a service page. |
| Main success scenario | 1. Customer describes the job and gives the address, city, state (one the provider covers), phone number and an optional preferred date. 2. System validates the input, creates the request in `REQUESTED` with a unique reference and notifies the provider in-app and by email. 3. Provider reads the request, optionally asks a question in the thread, and sends a quote (price, message, proposed date); the request becomes `QUOTED` and the quote is posted to the thread. 4. Customer accepts the quote; the request becomes `ACCEPTED` and the provider's phone number and email are shown. 5. Provider does the job, is paid by the customer directly, and marks it completed. 6. Customer reviews the job; the service's rating is updated. |
| Alternative flows | 1a. State not covered, own service, or an open request for the same service already exists: request refused with a message. 3a. Provider declines with a reason: `DECLINED`, customer notified. 3b. Provider revises the quote: stays `QUOTED`. 4a. Customer cancels with a reason (any time before completion): `CANCELLED`, provider notified. 5a. Provider cancels a booked job with a reason: `CANCELLED`. Any step attempted out of order, by the wrong party, or after a concurrent change is refused. |
| Postconditions | Request `COMPLETED` with at most one review; `service.jobsCompleted`, `ratingAvg` and `ratingCount` updated. No payment, commission or ledger entry is recorded. |
| Requirements | FR-52 – FR-57, FR-59 |

---

## 4.2 Sequence Diagrams

### 4.2.1 Multi-vendor checkout and payment

The diagram shows the two independent confirmation paths (browser redirect and webhook) converging on the same idempotent `confirmPayment` operation. Whichever path commits first performs fulfilment; the other finds the payment already `SUCCESSFUL` and does nothing.

<!-- diagram: seq-checkout-payment -->
```mermaid
sequenceDiagram
  autonumber
  actor C as Customer
  participant B as Browser
  participant A as placeOrderAction
  participant O as order.service
  participant P as payment.service
  participant G as PaymentGateway
  participant F as Flutterwave
  participant CB as Callback route
  participant WH as Webhook route
  participant DB as PostgreSQL

  C->>B: Choose address and click Place order
  B->>A: POST FormData (addressId, notes)
  A->>A: requireUser() and Zod checkoutSchema
  A->>O: placeOrder(buyer, input)
  O->>DB: Load cart lines, products, vendors and platform settings
  O->>O: quoteCheckout() groups lines by vendor and<br/>computes shipping, commission and vendor net
  O->>O: Refuse the order if the total exceeds ₦20,000,000
  O->>DB: INSERT order PENDING_PAYMENT with address snapshot,<br/>one vendor_order per vendor AWAITING_PAYMENT,<br/>order_item snapshots and order_event rows
  O->>DB: Re-check every product is ACTIVE and in stock
  O->>DB: INSERT payment PENDING (unique txRef, amountKobo)
  O->>G: initializePayment(txRef, amount, redirect_url)
  G->>F: POST /v3/payments
  F-->>G: Hosted checkout link
  G-->>O: checkoutUrl
  O->>DB: UPDATE payment SET checkoutUrl
  O-->>A: orderId and checkoutUrl
  A-->>B: redirect(checkoutUrl)
  B->>F: Open hosted checkout page
  C->>F: Pay by card, bank transfer or USSD

  par Browser redirect path
    F-->>B: Redirect to callback with status, tx_ref, transaction_id
    B->>CB: GET /api/payments/flutterwave/callback
    CB->>P: confirmPayment(txRef, transactionId)
  and Webhook path
    F->>WH: POST charge.completed with verif-hash header
    WH->>WH: isValidWebhookSignature() constant-time, else HTTP 401
    WH->>P: confirmPayment(data.tx_ref, data.id)
  end

  Note over P,DB: Each path executes the steps below independently
  P->>G: verifyTransaction(transactionId)
  G->>F: GET /v3/transactions/:id/verify
  F-->>G: status, tx_ref, amount, currency
  G-->>P: Verified transaction
  P->>P: Check tx_ref matches, status, currency NGN,<br/>amount at least the expected amount

  alt Not successful, or amount or currency mismatch
    P->>DB: UPDATE payment FAILED and order PAYMENT_FAILED (conditional)
  else Verified successful
    critical One database transaction (fulfilPaidOrder)
      P->>DB: UPDATE payment SET SUCCESSFUL WHERE id matches AND status is not SUCCESSFUL
      alt 0 rows updated, another call already confirmed it
        P->>P: Return already_paid (idempotent no-op)
      else 1 row updated, this call performs fulfilment
        loop Each vendor_order of the order
          P->>DB: UPDATE product SET stockQty = stockQty - qty WHERE stockQty is at least qty
          alt All items reserved
            P->>DB: vendor_order PROCESSING, order_event,<br/>ledger SALE_CREDIT (+) and COMMISSION (-) held
          else Some item short
            P->>DB: Restore reserved stock, vendor_order CANCELLED, refundRequired
          end
        end
        P->>DB: order PAID (derived) and paidAt, remove purchased cart items,<br/>notify customer, vendors, and admins if refunds are needed
      end
    end
    P--)C: Order confirmation email via SMTP (asynchronous)
  end

  CB->>CB: refreshProductCache() marks the product cache stale
  CB-->>B: Redirect to /checkout/result?status=paid
  WH->>WH: refreshProductCache()
  WH-->>F: HTTP 200 received
```

*Figure 4.5 – Checkout and payment confirmation (`order.service.ts`, `payment.service.ts`, `flutterwave.ts`, callback and webhook routes).*

### 4.2.2 Vendor onboarding and approval

<!-- diagram: seq-vendor-onboarding -->
```mermaid
sequenceDiagram
  autonumber
  actor U as Applicant
  participant B as Browser /sell
  participant VA as Vendor actions
  participant VS as vendor.service
  participant G as PaymentGateway
  participant F as Flutterwave
  participant DB as PostgreSQL
  actor AD as Administrator
  participant AA as Admin actions
  participant M as SMTP

  U->>B: Fill store details, select bank, enter account number
  B->>VA: resolveAccountAction(bankCode, accountNumber)
  VA->>VA: requireUser() and Zod bankDetailsSchema (10-digit NUBAN)
  VA->>VS: resolveBankAccount(accountNumber, bankCode)
  VS->>G: listBanks()
  G->>F: GET /v3/banks/NG
  F-->>G: Bank list
  VS->>G: resolveAccount(accountNumber, bankCode)
  G->>F: POST /v3/accounts/resolve
  F-->>G: account_name
  G-->>VS: accountName
  VS-->>VA: accountName and bankName
  VA-->>B: Display the resolved account name for confirmation

  U->>B: Submit application
  B->>VA: applyAsVendorAction(form)
  VA->>VA: requireUser() and Zod vendorApplicationSchema
  VA->>VS: applyAsVendor(user, input)
  VS->>DB: Find existing vendor_profile of the user
  alt User is an admin, or has a non-rejected application
    VS-->>VA: AppError shown to the applicant
  else New application or re-application after rejection
    VS->>G: resolveBankAccount() again on the server
    G->>F: GET /v3/banks/NG and POST /v3/accounts/resolve
    F-->>G: account_name
    VS->>DB: Generate a unique store slug
    VS->>DB: BEGIN, INSERT or UPDATE vendor_profile PENDING with verified accountName,<br/>INSERT notification for every admin, COMMIT
    VA-->>B: Application submitted
  end

  AD->>AA: Open the application and click Approve
  AA->>AA: requireAdmin()
  AA->>VS: approveVendor(adminId, vendorId)
  VS->>DB: BEGIN
  VS->>DB: Load profile and check status is PENDING or SUSPENDED
  VS->>DB: UPDATE vendor_profile SET APPROVED and approvedAt
  VS->>DB: UPDATE user SET role = vendor
  VS->>DB: INSERT audit_log vendor.approve and notification for applicant
  VS->>DB: COMMIT
  VS--)M: Store approved email to the business email
  AA->>AA: updateTag(products) and refresh()
  AA-->>AD: Vendor approved

  opt Rejection instead of approval
    AD->>AA: rejectVendorAction(id, reason)
    AA->>VS: rejectVendor(adminId, vendorId, reason)
    VS->>DB: Status REJECTED with reason, audit vendor.reject, notification
    VS--)M: Application update email
  end

  U->>B: Open /vendor
  Note over U,B: requireVendor() now passes (role vendor, store APPROVED)
```

*Figure 4.6 – Vendor onboarding with bank-account resolution and administrator approval (`vendor.service.ts`, `actions/vendor.ts`, `actions/admin.ts`).*

### 4.2.3 Order fulfilment and earnings release

<!-- diagram: seq-fulfilment-earnings -->
```mermaid
sequenceDiagram
  autonumber
  actor V as Vendor
  actor C as Customer
  participant VA as Vendor actions
  participant SA as Shop actions
  participant O as order.service
  participant SM as order-state.ts
  participant L as ledger.service
  participant R as review.service
  participant DB as PostgreSQL
  participant M as SMTP

  Note over V,DB: Precondition: payment confirmed, vendor_order PROCESSING,<br/>SALE_CREDIT and COMMISSION entries held (availableAt is null)

  V->>VA: shipOrderAction(vendorOrderId, carrier, trackingNumber)
  VA->>VA: requireVendor() and Zod shipSchema
  VA->>O: shipVendorOrder(vendor actor, input)
  O->>DB: BEGIN and load vendor_order with order and vendor
  O->>O: loadForActor() requires vendorId to equal the acting vendor
  O->>SM: assertTransition(PROCESSING, SHIPPED)
  O->>DB: UPDATE vendor_order SET SHIPPED, carrier, trackingNumber, shippedAt<br/>WHERE id matches AND status = PROCESSING
  O->>DB: INSERT order_event and customer notification, COMMIT
  O--)M: Order shipped email to the customer

  C->>SA: confirmDeliveryAction(vendorOrderId)
  SA->>SA: requireUser()
  SA->>O: markDelivered(customer actor, vendorOrderId)
  O->>DB: BEGIN and load vendor_order
  O->>O: loadForActor() requires the order to belong to the customer
  O->>SM: assertTransition(SHIPPED, DELIVERED)
  O->>DB: UPDATE vendor_order SET DELIVERED, deliveredAt WHERE status = SHIPPED
  O->>DB: Read platform_setting.holdDays
  O->>DB: UPDATE ledger_entry SET availableAt = deliveredAt + holdDays<br/>WHERE vendorOrderId matches AND availableAt is null
  O->>DB: INSERT order_event
  O->>SM: deriveOrderStatus(current, shipment statuses)
  O->>DB: UPDATE order SET COMPLETED if every shipment is terminal
  O->>DB: INSERT vendor notification, COMMIT

  Note over V,DB: The hold period elapses. No scheduled job is required.

  V->>L: Open /vendor/earnings (page calls getVendorBalances)
  L->>DB: SUM amounts with availableAt at or before now (available)<br/>and with availableAt null or in the future (pending)
  L-->>V: Available balance now includes the shipment's net earnings

  C->>SA: submitReviewAction(orderItemId, rating, title, comment)
  SA->>R: createReview(userId, input)
  R->>DB: BEGIN, check ownership, shipment DELIVERED, no existing review
  R->>DB: INSERT review, recompute product ratingAvg and ratingCount,<br/>notify vendor, COMMIT
```

*Figure 4.7 – Fulfilment, delivery confirmation, hold release and review (`order.service.ts`, `ledger.service.ts`, `review.service.ts`).*

### 4.2.4 Payout request and approval

<!-- diagram: seq-payout -->
```mermaid
sequenceDiagram
  autonumber
  actor V as Vendor
  participant VA as requestPayoutAction
  participant PS as payout.service
  participant L as ledger.service
  participant DB as PostgreSQL
  actor AD as Administrator
  participant AA as Admin actions
  participant G as PaymentGateway
  participant F as Flutterwave
  participant WH as Webhook route
  participant M as SMTP

  V->>VA: Request payout (amount in naira)
  VA->>VA: requireVendor() and Zod payoutRequestSchema (naira to kobo)
  VA->>PS: requestPayout(vendorId, amountKobo)
  PS->>DB: BEGIN
  PS->>DB: SELECT id FROM vendor_profile WHERE id = vendorId FOR UPDATE
  Note right of DB: A concurrent request by the same vendor waits here
  PS->>DB: Check store APPROVED and read minPayoutKobo
  PS->>L: getVendorBalances(vendorId, tx)
  L->>DB: SUM available and pending ledger entries
  PS->>PS: Check amount is at most ₦20,000,000, then<br/>validatePayoutAmount(amount, available, minimum)
  alt Above the limit, below minimum or above available balance
    PS-->>VA: AppError and rollback
  else Valid amount
    PS->>DB: INSERT payout REQUESTED with reference and bank snapshot
    PS->>DB: INSERT ledger_entry PAYOUT_DEBIT (-amount, available now)
    PS->>DB: INSERT notification for every admin, COMMIT
    PS-->>VA: Payout requested
  end

  AD->>AA: approvePayoutAction(payoutId, method)
  AA->>AA: requireAdmin()
  AA->>PS: approvePayout(adminId, payoutId, method)
  PS->>DB: UPDATE payout SET PROCESSING WHERE id matches AND status = REQUESTED
  alt 0 rows updated
    PS-->>AA: AppError, payout no longer awaiting approval
  else Claimed by this administrator
    alt Manual payment
      PS->>PS: finalisePayout(PAID)
    else Flutterwave transfer
      PS->>G: createTransfer(reference, amount, bankCode, accountNumber)
      G->>F: POST /v3/transfers
      alt Transfer could not be initiated
        F-->>G: Error
        PS->>DB: UPDATE payout SET REQUESTED (claim released)
        PS-->>AA: AppError, retry or pay manually
      else Transfer accepted
        F-->>G: Transfer id and status
        PS->>DB: UPDATE payout SET providerTransferId, INSERT audit payout.approve
        Note over PS,F: If the response is already SUCCESSFUL or FAILED<br/>(for example in simulation mode) finalisePayout runs at once
        F->>WH: Later, POST transfer.completed with verif-hash
        WH->>WH: Validate signature, else HTTP 401
        WH->>PS: handleTransferWebhook(transferId)
        PS->>G: fetchTransfer(transferId)
        G->>F: GET /v3/transfers/:id
        F-->>G: Status and reference
        PS->>PS: finalisePayout(PAID or FAILED)
      end
    end
    PS->>DB: BEGIN, UPDATE payout SET final status WHERE status = PROCESSING (idempotent)
    opt Status FAILED
      PS->>DB: INSERT ledger_entry PAYOUT_REVERSAL (+amount)
    end
    PS->>DB: INSERT vendor notification and audit_log, COMMIT
    PS--)M: Payout sent email (PAID only)
  end

  opt Rejection
    AD->>AA: rejectPayoutAction(payoutId, reason)
    AA->>PS: rejectPayout(adminId, payoutId, reason)
    PS->>DB: UPDATE payout SET REJECTED WHERE status = REQUESTED,<br/>INSERT PAYOUT_REVERSAL (+amount), notification and audit payout.reject
  end
```

*Figure 4.8 – Payout request, approval, transfer webhook and rejection (`payout.service.ts`, `ledger.service.ts`, webhook route).*

---

## 4.3 Activity Diagrams: Order Lifecycle

The order lifecycle is shown in two parts. Part 1 covers checkout and payment confirmation and ends when each vendor shipment is either confirmed (`PROCESSING`) or cancelled. Part 2 continues with fulfilment, completion and settlement of the confirmed shipments.

### 4.3.1 Part 1: checkout and payment

<!-- diagram: activity-checkout-payment -->
```mermaid
---
config:
  flowchart:
    wrappingWidth: 300
---
flowchart TD
  Start(("Start")) --> Browse["Customer browses and adds items to cart"]
  Browse --> CartOK{"Cart valid?<br/>active, in stock, vendor approved"}
  CartOK -- No --> FixCart["Customer adjusts or removes flagged items"]
  FixCart --> CartOK
  CartOK -- Yes --> Create["Customer selects address. System splits the cart by vendor,<br/>computes shipping, commission and totals, and creates<br/>Order PENDING_PAYMENT with one VendorOrder<br/>per vendor AWAITING_PAYMENT"]
  Create --> Avail{"Products still active<br/>and in stock?"}
  Avail -- No --> NotAvail["Show error, order stays unpaid"]
  NotAvail --> CancelQ
  Avail -- Yes --> Pay["Customer pays on Flutterwave hosted checkout.<br/>System re-verifies the transaction<br/>via callback and/or webhook"]
  Pay --> Ok{"Successful, reference,<br/>amount and currency correct?"}
  Ok -- No --> Failed["Payment FAILED, Order PAYMENT_FAILED"]
  Failed --> Retry{"Customer retries?"}
  Retry -- Yes --> Avail
  Retry -- No --> CancelQ{"Customer cancels<br/>unpaid order?"}
  CancelQ -- Yes --> Cancelled["Order and shipments CANCELLED"]
  Cancelled --> End1(("End"))
  CancelQ -- No --> Unpaid["Order remains unpaid"]
  Unpaid --> End2(("End"))
  Ok -- Yes --> First{"First confirmation<br/>of this payment?"}
  First -- No --> Dup["Ignore duplicate confirmation"]
  Dup --> End3(("End"))
  First -- Yes --> Each[["For each vendor shipment"]]
  Each --> Stock{"Stock reserved by<br/>conditional decrement?"}
  Stock -- No --> AutoCancel["Shipment CANCELLED,<br/>refund flagged, admins notified"]
  Stock -- Yes --> Proc["Shipment PROCESSING,<br/>SALE_CREDIT and COMMISSION held"]
  AutoCancel --> Paid["Order status derived:<br/>PAID, or CANCELLED if no shipment confirmed"]
  Proc --> Paid
  Paid --> ToPart2(("Part 2"))
```

*Figure 4.9 – Activity diagram, part 1: checkout and payment.*

### 4.3.2 Part 2: fulfilment and settlement

<!-- diagram: activity-fulfilment-settlement -->
```mermaid
---
config:
  flowchart:
    wrappingWidth: 300
---
flowchart TD
  FromPart1(("From Part 1")) --> Proc["Shipment PROCESSING"]
  Proc --> Decide{"Vendor action"}
  Decide -- "Cancel before shipping" --> VCancel["Shipment CANCELLED, restock,<br/>REVERSAL entry, refund flagged"]
  Decide -- "Ship" --> Shipped["Shipment SHIPPED with carrier<br/>and tracking number"]
  Shipped --> Delivered["Shipment DELIVERED<br/>customer confirms or vendor/admin marks"]
  Delivered --> Hold["Ledger availableAt set to<br/>delivery time + hold days"]
  Hold --> Join{"All shipments delivered<br/>or cancelled?"}
  VCancel --> Join
  Join -- No --> Wait["Order stays PAID while<br/>other shipments progress"]
  Wait --> Join
  Join -- Yes --> AllC{"All shipments<br/>cancelled?"}
  AllC -- Yes --> OCancel["Order CANCELLED,<br/>admin refunds and records refund"]
  OCancel --> End1(("End"))
  AllC -- No --> Done["Order COMPLETED"]
  Done --> Review["Customer reviews delivered items"]
  Done --> Release["Hold period elapses,<br/>earnings become available"]
  Release --> Payout["Vendor requests payout,<br/>admin approves and pays"]
  Review --> End2(("End"))
  Payout --> End2
```

*Figure 4.10 – Activity diagram, part 2: fulfilment and settlement.*

---

## 4.4 State-Machine Diagrams

### 4.4.1 Order

The overall order status is never set arbitrarily after payment: it is derived from the statuses of its shipments by the pure function `deriveOrderStatus` (`src/server/domain/order-state.ts`).

<!-- diagram: state-order -->
```mermaid
stateDiagram-v2
  direction LR
  [*] --> PENDING_PAYMENT : placeOrder
  PENDING_PAYMENT --> PAID : payment verified, at least one shipment confirmed
  PENDING_PAYMENT --> PAYMENT_FAILED : verification failed or amount mismatch
  PENDING_PAYMENT --> CANCELLED : customer cancels unpaid order, or every shipment out of stock at confirmation
  PAYMENT_FAILED --> PENDING_PAYMENT : customer retries payment
  PAYMENT_FAILED --> PAID : an earlier attempt is later verified successful
  PAYMENT_FAILED --> CANCELLED : customer cancels
  PAID --> COMPLETED : every shipment delivered or cancelled
  PAID --> CANCELLED : every shipment cancelled
  COMPLETED --> [*]
  CANCELLED --> [*]
  note right of CANCELLED
    A payment that arrives after
    cancellation leaves the order
    CANCELLED and flags its
    shipments for refund
  end note
```

*Figure 4.11 – Order state machine.*

### 4.4.2 Vendor order (shipment)

The permitted transitions are exactly those in the constant `VENDOR_ORDER_TRANSITIONS`:

| From | Allowed next states |
|---|---|
| `AWAITING_PAYMENT` | `PROCESSING`, `CANCELLED` |
| `PROCESSING` | `SHIPPED`, `CANCELLED` |
| `SHIPPED` | `DELIVERED` |
| `DELIVERED` | none (terminal) |
| `CANCELLED` | none (terminal) |

Every fulfilment operation calls `assertTransition(from, to)`, which throws an `INVALID_TRANSITION` error (HTTP 409 semantics) for any other change.

<!-- diagram: state-vendor-order -->
```mermaid
stateDiagram-v2
  direction LR
  [*] --> AWAITING_PAYMENT : order placed
  AWAITING_PAYMENT --> PROCESSING : payment confirmed and stock reserved
  AWAITING_PAYMENT --> CANCELLED : unpaid order cancelled, or out of stock at confirmation
  PROCESSING --> SHIPPED : vendor ships with carrier and tracking number
  PROCESSING --> CANCELLED : vendor or admin cancels (restock, REVERSAL, refund flagged)
  SHIPPED --> DELIVERED : customer confirms, or vendor or admin marks delivered
  DELIVERED --> [*]
  CANCELLED --> [*]
  note right of DELIVERED
    Starts the earnings hold:
    availableAt = deliveredAt + holdDays
  end note
```

*Figure 4.12 – Vendor order (shipment) state machine.*

### 4.4.3 Payout

<!-- diagram: state-payout -->
```mermaid
stateDiagram-v2
  direction LR
  [*] --> REQUESTED : vendor requests, PAYOUT_DEBIT reserves funds
  REQUESTED --> PROCESSING : admin approves and claims it
  REQUESTED --> REJECTED : admin rejects, PAYOUT_REVERSAL returns funds
  PROCESSING --> REQUESTED : transfer could not be initiated, claim released
  PROCESSING --> PAID : manual payment recorded or transfer successful
  PROCESSING --> FAILED : transfer failed, PAYOUT_REVERSAL returns funds
  PAID --> [*]
  REJECTED --> [*]
  FAILED --> [*]
```

*Figure 4.13 – Payout state machine (`payout.service.ts`). Each transition is applied with a conditional update on the current status, which makes administrator double-clicks and repeated webhooks harmless.*

### 4.4.4 Vendor profile (store)

<!-- diagram: state-vendor-profile -->
```mermaid
stateDiagram-v2
  direction LR
  [*] --> PENDING : applyAsVendor with verified bank account
  PENDING --> APPROVED : admin approves, user role set to vendor
  PENDING --> REJECTED : admin rejects with reason
  REJECTED --> PENDING : applicant corrects and re-applies
  APPROVED --> SUSPENDED : admin suspends with reason, or owner account banned
  SUSPENDED --> APPROVED : admin reinstates
  note right of SUSPENDED
    Products hidden and payouts blocked.
    requireVendor() redirects to /sell.
    Unbanning the owner does not
    reinstate the store automatically
  end note
```

*Figure 4.14 – Vendor profile state machine (`vendor.service.ts`, `setVendorStatus` with its `allowedFrom` lists).*

### 4.4.5 Product

<!-- diagram: state-product -->
```mermaid
stateDiagram-v2
  [*] --> DRAFT : vendor saves as draft
  [*] --> PENDING_REVIEW : vendor submits
  DRAFT --> PENDING_REVIEW : vendor submits
  REJECTED --> PENDING_REVIEW : vendor edits and resubmits
  ARCHIVED --> PENDING_REVIEW : vendor resubmits
  PENDING_REVIEW --> DRAFT : vendor saves as draft
  REJECTED --> DRAFT : vendor saves as draft
  ARCHIVED --> DRAFT : vendor saves as draft
  PENDING_REVIEW --> ACTIVE : admin approves
  REJECTED --> ACTIVE : admin approves after reconsideration
  PENDING_REVIEW --> REJECTED : admin rejects with reason
  ACTIVE --> REJECTED : admin takes listing down with reason
  ACTIVE --> ACTIVE : vendor edits, listing stays live
  ACTIVE --> ARCHIVED : vendor archives
  DRAFT --> ARCHIVED : vendor archives
  DRAFT --> [*] : vendor deletes, never ordered
  ARCHIVED --> [*] : vendor deletes, never ordered
  note left of PENDING_REVIEW
    With autoApproveProducts enabled,
    every submit goes directly to ACTIVE
  end note
  note right of ACTIVE
    Visible to shoppers only while the
    vendor's store is APPROVED
  end note
```

*Figure 4.15 – Product state machine (`product.service.ts`). Administrator decisions are state-checked by `moderateProduct`: approval is accepted only from `PENDING_REVIEW` or `REJECTED`, rejection only from `PENDING_REVIEW` (rejecting a submission) or `ACTIVE` (taking a listing down). Edits to an `ACTIVE` product deliberately keep it live without re-review. Archiving and deletion are vendor actions permitted from any state (deletion only for products that have never been ordered); the most common cases are shown.*

---

## 4.5 Class Diagrams: Service and Domain Layers

The service layer is implemented as TypeScript modules of exported functions rather than classes; each module is modelled below as a «service» class whose operations are the exported functions. Domain modules are modelled as «domain» classes and contain only pure functions. Dashed arrows are «use» dependencies; the dotted realisation arrows show the two implementations of the `PaymentGateway` interface (Strategy pattern).

### 4.5.1 Transactional core: checkout, payment, fulfilment and settlement

<!-- diagram: class-core -->
```mermaid
classDiagram
  direction LR
  class OrderService {
    <<service>>
    +getCheckoutQuote(userId)
    +placeOrder(buyer, input)
    +startPayment(orderId, buyer)
    +cancelUnpaidOrder(userId, orderId)
    +reserveStock(tx, items) boolean
    +restock(tx, items)
    +syncOrderStatus(tx, orderId) OrderStatus
    +shipVendorOrder(actor, input)
    +markDelivered(actor, vendorOrderId)
    +cancelVendorOrder(actor, input)
    +reverseEarnings(tx, vendorOrderId, vendorId, description)
    +markRefunded(adminId, vendorOrderId)
  }
  class PaymentService {
    <<service>>
    +confirmPayment(txRef, transactionId) ConfirmResult
    +reverifyPayment(paymentId) ConfirmResult
    -markPaymentFailed(paymentId, orderId, verified, reason)
    -fulfilPaidOrder(paymentId, verified) ConfirmResult
  }
  class PayoutService {
    <<service>>
    +requestPayout(vendorId, amountKobo) Payout
    +approvePayout(adminId, payoutId, method)
    +finalisePayout(payoutId, status)
    +rejectPayout(adminId, payoutId, reason)
    +handleTransferWebhook(transferId)
  }
  class LedgerService {
    <<service>>
    +getVendorBalances(vendorId, client, now) VendorBalances
    +listLedgerEntries(vendorId, page)
  }
  class CartService {
    <<service>>
    +getCart(userId) CartView
    +addToCart(userId, productId, quantity)
    +updateCartItem(userId, itemId, quantity)
    +removeCartItem(userId, itemId)
  }
  class SettingsService {
    <<service>>
    +getSettings(client)
    +getPricingSettings(client) PricingSettings
    +updateSettings(actorId, input)
  }
  class NotificationService {
    <<service>>
    +notify(client, input)
    +notifyAdmins(client, input)
    +emailUser(to, subject, content)
  }
  class AuditService {
    <<service>>
    +audit(client, entry)
    +listAuditLogs(filter)
  }
  class PaymentGateway {
    <<interface>>
    +name
    +initializePayment(input) checkoutUrl
    +verifyTransaction(transactionId) VerifiedTransaction
    +verifyByReference(txRef) VerifiedTransaction
    +listBanks() List~Bank~
    +resolveAccount(accountNumber, bankCode) accountName
    +createTransfer(input) TransferResult
    +fetchTransfer(transferId) TransferResult
  }
  class FlutterwaveGateway {
    <<adapter>>
    -flwRequest(path, init)
  }
  class SimulatedGateway {
    <<adapter>>
    -parseSimulatedId(transactionId)
  }
  class Pricing {
    <<domain>>
    +quoteCheckout(lines, settings, overrides) CheckoutQuote
    +shippingFor(subtotalKobo, settings) number
  }
  class OrderStateMachine {
    <<domain>>
    +VENDOR_ORDER_TRANSITIONS
    +canTransition(from, to) boolean
    +assertTransition(from, to)
    +isTerminal(status) boolean
    +deriveOrderStatus(current, shipments) OrderStatus
  }
  class LedgerRules {
    <<domain>>
    +computeBalances(entries, now) Balances
    +releaseDate(deliveredAt, holdDays) Date
    +validatePayoutAmount(amount, available, minimum) string
  }
  class Money {
    <<utility>>
    +applyBps(amountKobo, bps) number
    +nairaToKobo(naira) number
    +koboToNaira(kobo) number
    +formatNaira(kobo) string
  }

  PaymentService ..> OrderService : reserveStock
  PaymentService ..> PaymentGateway : verifyTransaction
  PaymentService ..> OrderStateMachine : deriveOrderStatus
  PaymentService ..> NotificationService
  OrderService ..> CartService : reads cart
  OrderService ..> Pricing : quoteCheckout
  OrderService ..> OrderStateMachine : assertTransition
  OrderService ..> LedgerRules : releaseDate
  OrderService ..> SettingsService
  OrderService ..> NotificationService
  OrderService ..> PaymentGateway : initializePayment
  PayoutService ..> LedgerService : getVendorBalances
  PayoutService ..> LedgerRules : validatePayoutAmount
  PayoutService ..> PaymentGateway : createTransfer
  PayoutService ..> SettingsService
  PayoutService ..> AuditService
  PayoutService ..> NotificationService
  Pricing ..> Money : applyBps
  PaymentGateway <|.. FlutterwaveGateway
  PaymentGateway <|.. SimulatedGateway
```

*Figure 4.16 – Class diagram of the transactional core (`order.service.ts`, `payment.service.ts`, `payout.service.ts`, `ledger.service.ts`, `src/server/domain`, `src/lib/flutterwave.ts`, `src/lib/money.ts`).*

### 4.5.2 Catalogue, onboarding and governance

Shared services that are fully specified in Figure 4.16 are shown here by name only.

<!-- diagram: class-management -->
```mermaid
classDiagram
  direction LR
  class CatalogService {
    <<service>>
    +searchProducts(params)
    +getBrandFacets(categorySlug)
    +getCategoryTree()
    +getProductBySlug(slug)
    +getProductReviews(productId)
    +getRelatedProducts(product)
    +getHomeRails()
    +getStorefront(slug)
  }
  class WishlistService {
    <<service>>
    +toggleWishlist(userId, productId) boolean
    +listWishlist(userId)
  }
  class VendorService {
    <<service>>
    +resolveBankAccount(accountNumber, bankCode)
    +applyAsVendor(user, input)
    +approveVendor(adminId, vendorId)
    +rejectVendor(adminId, vendorId, reason)
    +suspendVendor(adminId, vendorId, reason)
    +setVendorCommission(adminId, vendorId, bps)
    +updateStoreSettings(vendorId, input, logoUrl)
    +updateBankDetails(vendorId, input)
  }
  class ProductService {
    <<service>>
    +createProduct(vendor, input, specs, imageUrls)
    +updateProduct(vendor, productId, input, specs, newImages, removeIds)
    +updateStock(vendorId, productId, stockQty)
    +archiveProduct(vendorId, productId)
    +deleteProduct(vendorId, productId)
    +countLowStock(vendorId) number
    +moderateProduct(adminId, productId, decision, reason)
    +setFeatured(adminId, productId, featured)
  }
  class ReviewService {
    <<service>>
    +createReview(userId, input)
    +replyToReview(vendorId, reviewId, reply)
    +setReviewHidden(adminId, reviewId, hidden)
  }
  class AdminService {
    <<service>>
    +setUserBanned(adminId, userId, banned, reason)
    +setUserRole(adminId, userId, role)
    +saveCategory(adminId, input, categoryId)
    +deleteCategory(adminId, categoryId)
    +saveBrand(adminId, name, brandId)
    +deleteBrand(adminId, brandId)
  }
  class AnalyticsService {
    <<service>>
    +getVendorDashboard(vendorId, days)
    +getAdminDashboard(days)
  }
  class SpecTemplates {
    <<domain>>
    +parseSpecTemplate(value) List~SpecField~
    +parseSpecValues(value) SpecValues
    +specsFromForm(template, input) SpecValues
    +formatSpecValue(field, value) string
  }
  class PaymentGateway {
    <<interface>>
  }
  class SettingsService {
    <<service>>
  }
  class NotificationService {
    <<service>>
  }
  class AuditService {
    <<service>>
  }

  WishlistService ..> CatalogService : publicProductWhere
  VendorService ..> PaymentGateway : listBanks, resolveAccount
  VendorService ..> AuditService
  VendorService ..> NotificationService
  ProductService ..> SettingsService : autoApproveProducts
  ProductService ..> AuditService
  ProductService ..> NotificationService
  ReviewService ..> AuditService
  ReviewService ..> NotificationService
  AdminService ..> AuditService
  AdminService ..> SpecTemplates : parseSpecTemplate
  AnalyticsService ..> ProductService : countLowStock
```

*Figure 4.17 – Class diagram of the catalogue, onboarding and governance services (`catalog`, `wishlist`, `vendor`, `product`, `review`, `admin` and `analytics` services, `src/server/domain/specs.ts`).*

### 4.5.3 Design patterns applied

| Pattern | Where | Purpose |
|---|---|---|
| Layered architecture | Whole application | Separation of presentation, control, business logic and data access. |
| Service layer | `src/server/services` | One entry point per use case, shared by all user interfaces and tested independently. |
| Strategy / Adapter | `PaymentGateway` with `flutterwaveGateway` and `simulatedGateway` | Swap the payment provider without changing business logic; offline testing and demonstration. |
| State machine | `VENDOR_ORDER_TRANSITIONS`, `assertTransition` | Centralised, testable rules for shipment status changes. |
| Unit of work | `db.$transaction(async (tx) => ...)` with the `Tx` client passed to helpers (`notify`, `audit`, `reserveStock`) | Several services' writes commit or roll back together. |
| Optimistic concurrency / compare-and-set | Conditional `updateMany ... where status = expected` | Idempotency and protection against concurrent updates without long-held locks. |
| Pessimistic locking | `SELECT ... FOR UPDATE` in `requestPayout` | Serialise balance-dependent payout requests. |
| Snapshot | Order items, shipping address, payout bank details | Preserve historical facts. |
| Append-only ledger | `ledger_entry` | Auditable wallet with no stored balance. |
| Front controller / guard | `proxy.ts`, `rbac.ts` helpers | Uniform authentication and authorisation checks. |
| State machine (rule table) | `src/server/domain/service-request.ts` (`canPerform`, `nextServiceStatus`) | One table states which party may take which step from which status in a service request. |

---

## 4.6 Services Module

The services module (see [02-architecture.md §2.8](02-architecture.md#28-services-module)) adds one new process: a customer requests a service from a specific provider, the provider quotes, the customer accepts, and the provider completes the job. Its use cases are included in Figures 4.1 to 4.4 (C19 – C23, V23 – V28, A23 – A24).

### 4.6.1 Service request, quote and completion

<!-- diagram: seq-service-request -->
```mermaid
sequenceDiagram
  autonumber
  actor C as Customer
  participant B as Browser /services/[slug]
  participant SA as Service actions
  participant RS as service-request.service
  participant D as domain service-request.ts
  participant DB as PostgreSQL
  actor P as Provider
  participant M as SMTP

  C->>B: Describe the job, address, state, phone, preferred date
  B->>SA: requestServiceAction(form)
  SA->>SA: requireUser() and Zod serviceRequestSchema
  SA->>RS: createServiceRequest(customer, input)
  RS->>DB: Load ACTIVE service of an APPROVED store
  alt State not covered, own service, or open request exists
    RS-->>SA: AppError shown on the form
  else Valid request
    RS->>DB: BEGIN, INSERT service_request REQUESTED (reference SR-...),<br/>INSERT notification for the provider, COMMIT
    RS-)M: Email the provider (after commit)
    SA-->>B: Redirect to /account/services/[id]?sent=1
  end

  P->>SA: sendQuoteAction(requestId, amount, note, visitDate)
  SA->>SA: requireVendor() and Zod quoteSchema
  SA->>RS: sendQuote(provider, input)
  RS->>DB: BEGIN, load request, check it belongs to the provider's store
  RS->>D: nextServiceStatus("quote", "provider", REQUESTED)
  D-->>RS: QUOTED
  RS->>DB: UPDATE service_request SET status = QUOTED, quote fields<br/>WHERE id = ? AND status = REQUESTED
  RS->>DB: INSERT service_message "Quote: ..." and notification for the customer, COMMIT
  RS-)M: Email the customer

  C->>SA: acceptQuoteAction(requestId)
  SA->>RS: acceptQuote(customer, requestId)
  RS->>D: nextServiceStatus("accept", "customer", QUOTED)
  D-->>RS: ACCEPTED
  RS->>DB: Conditional UPDATE to ACCEPTED, notify provider, COMMIT
  SA-->>C: Page now shows the provider's phone number and email

  P->>SA: completeRequestAction(requestId)
  SA->>RS: completeServiceRequest(provider, requestId)
  RS->>DB: Conditional UPDATE to COMPLETED, service.jobsCompleted + 1,<br/>notify customer, COMMIT
  C->>SA: reviewServiceAction(requestId, rating, comment)
  SA->>RS: reviewServiceRequest(customer, input)
  RS->>DB: INSERT service_review (unique per request),<br/>recompute service.ratingAvg and ratingCount, COMMIT
```

*Figure 4.18 – Service request from request to review (`service-request.service.ts`, `actions/services.ts`, `src/server/domain/service-request.ts`). Messages in the thread (`postServiceMessage`) follow the same pattern: an ownership check, one insert and a notification to the other party, plus an email after commit.*

### 4.6.2 Service request state machine

The permitted steps are the rules in `src/server/domain/service-request.ts`:

| Action | Who | From | To |
|---|---|---|---|
| quote | Provider | `REQUESTED`, `QUOTED` | `QUOTED` |
| decline | Provider | `REQUESTED`, `QUOTED` | `DECLINED` |
| accept | Customer | `QUOTED` | `ACCEPTED` |
| complete | Provider | `ACCEPTED` | `COMPLETED` |
| cancel | Customer | `REQUESTED`, `QUOTED`, `ACCEPTED` | `CANCELLED` |
| cancel | Provider | `ACCEPTED` | `CANCELLED` |

`nextServiceStatus(action, party, status)` returns the new status or throws a user-facing error; the service applies it with a conditional update on the current status, so two concurrent steps cannot both succeed.

<!-- diagram: state-service-request -->
```mermaid
stateDiagram-v2
  direction LR
  [*] --> REQUESTED : customer sends request
  REQUESTED --> QUOTED : provider sends quote
  QUOTED --> QUOTED : provider revises quote
  QUOTED --> ACCEPTED : customer accepts quote
  ACCEPTED --> COMPLETED : provider marks job completed
  REQUESTED --> DECLINED : provider declines with reason
  QUOTED --> DECLINED : provider declines with reason
  REQUESTED --> CANCELLED : customer cancels with reason
  QUOTED --> CANCELLED : customer cancels with reason
  ACCEPTED --> CANCELLED : customer or provider cancels with reason
  COMPLETED --> [*]
  DECLINED --> [*]
  CANCELLED --> [*]
  note right of ACCEPTED
    Provider's phone number and
    email shown to the customer
  end note
  note right of COMPLETED
    One review per request;
    thread stays open
  end note
```

*Figure 4.19 – Service request state machine (`src/server/domain/service-request.ts`, `service-request.service.ts`). Messages can be posted while the request is open or completed; declined and cancelled requests are read-only.*

A service listing has a simpler life cycle held in `service.status`: `ACTIVE` (public) and `PAUSED` (hidden by the provider) alternate at the provider's choice; an administrator can move either to `SUSPENDED` with a reason and back to `ACTIVE`, and the provider cannot resume a suspended service. A service is deleted only if it has never been requested.

