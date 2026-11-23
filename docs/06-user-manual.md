<!--
Screenshots used in this manual (docs/screenshots/, 1440×900, captured by tests/e2e/screenshots.spec.ts):

  home.png  home-dark.png  sign-in.png  sign-up.png  forbidden.png
  category-page.png  search-results.png  catalog-filters.png  product-detail.png  product-specs.png
  product-reviews.png  vendor-storefront.png  wishlist.png  addresses.png  cart.png  checkout.png
  payment-simulator.png  checkout-result.png  orders-list.png  order-detail-tracking.png
  confirm-delivery.png  write-review.png  notifications.png  sell-apply.png  sell-pending.png
  vendor-dashboard.png  vendor-dashboard-dark.png  vendor-products.png  vendor-product-form.png
  vendor-inventory.png  vendor-orders.png  vendor-order-detail.png  vendor-ship-dialog.png
  vendor-earnings.png  vendor-payouts.png  vendor-reviews.png  vendor-settings.png
  admin-dashboard.png  admin-dashboard-dark.png  admin-vendors.png  admin-vendor-detail.png
  admin-products.png  admin-product-detail.png  admin-reject-dialog.png  admin-categories.png
  admin-brands.png  admin-orders.png  admin-orders-table.png  admin-order-detail.png
  admin-payouts.png  admin-users.png  admin-reviews.png  admin-settings.png  admin-audit-log.png
  services-list.png  service-detail.png  customer-service-request.png  vendor-service-request.png
  admin-services.png
-->

# 6. User Manual

This manual explains, step by step, how each type of user works with Agatesedge: customers who shop and hire engineers, vendors who sell products or offer services, and administrators who run the marketplace. It assumes the system is running locally (see [07-deployment.md](07-deployment.md)) at http://localhost:3000 with the demonstration data loaded and the payment simulator switched on. Button and field names are written in **bold** exactly as they appear on screen.

---

## 6.1 Getting Started

### 6.1.1 Demonstration accounts

The seed data creates the following accounts. **All accounts use the password `Password123!`.** The sign-in page also offers buttons that fill in the demo accounts (**Customer**, **Vendor**, **Engineer** and, locally, **Admin**).

| Email | Role | Description |
|---|---|---|
| `admin@demo.test` | Administrator | Platform administrator |
| `vendor1@demo.test` | Vendor | Gadget Hub Lagos (phones and accessories, Computer Village, Ikeja) |
| `vendor2@demo.test` | Vendor | TechNova Computers (laptops and gaming, Abuja; 8 % commission) |
| `vendor3@demo.test` | Vendor | Circuit Corner Electronics (Arduino, Raspberry Pi and components, Enugu) |
| `vendor4@demo.test` | Vendor | PowerPlus Energy & Home (inverters, batteries and TVs, Ibadan; also offers inverter installation) |
| `vendor5@demo.test` | Vendor applicant | Sound & Vision Store, an application **awaiting approval** |
| `vendor6@demo.test` | Vendor | Sparkline Electricals (cables, switches, breakers and lighting, Alaba International Market, Lagos; also offers lighting and socket installation) |
| `vendor7@demo.test` | Vendor | NetCore Networks (routers, PoE switches, access points and cabling, Abuja; also offers structured cabling) |
| `vendor8@demo.test` | Service provider ("Engineer" button) | Brightline Electrical Services (wiring, distribution boards, fault finding and inspections in Lagos and Ogun), with service requests at every stage |
| `vendor9@demo.test` | Service provider | SunHarvest Solar Installers (solar and inverter systems, Abuja and the North) |
| `vendor10@demo.test` | Service provider | SafeWatch Security Systems (CCTV, alarms and office networks, Port Harcourt, Lagos and Abuja) |
| `vendor11@demo.test` | Service provider | CoolPoint Cooling & Appliance Repairs (air-conditioners, generators and appliances, Ibadan and the South-West) |
| `customer@demo.test` | Customer | Chioma Okafor, with a saved Lagos address, order history and service requests (one with a quote waiting) |

### 6.1.2 Creating an account and signing in

1. Click **Create account** in the header (or open `/sign-up`).
2. Enter your **Full name**, **Email** and a **Password** of at least 8 characters, and repeat it in **Confirm password**.
3. Submit. You are signed in immediately and returned to the shop.

![Create your account](screenshots/sign-up.png)

To sign in later, click **Sign in**, enter your email and password and submit. Customers return to the shop, vendors go to the Vendor Center (`/vendor`) and administrators to the administration console (`/admin`). If you were sent to the sign-in page from a protected page, you are returned to that page afterwards.

![Welcome back (sign in)](screenshots/sign-in.png)

To sign out, open the account menu (your initials in the top-right corner) and choose **Sign out**.

### 6.1.3 Light and dark theme

Agatesedge opens in the light theme. To change it, click the sun/moon button (**Change theme**) in the storefront header, in the top bar of the Vendor Center or administration console, or on the sign-in page, and pick **Light**, **Dark** or **System**. Your choice is remembered on this device. If your device is set to reduce motion, Agatesedge turns off its animations.

![Home page in the dark theme](screenshots/home-dark.png)

### 6.1.4 Notifications and email

The bell icon shows the number of unread notifications (for example "Payment received", "Your order is on the way", "New order received", "New service request", "You have a quote"). Open it to read recent notifications and follow their links. Customers can also see all notifications under **My account › Notifications**. Important events are also sent by email; in the local environment emails are captured by Mailpit at http://localhost:8025.

![Notifications page](screenshots/notifications.png)

### 6.1.5 Access rules

Your orders, cart and checkout require you to be signed in. The Vendor Center requires an approved store and the administration console requires the administrator role. If you open a page your account may not use, Agatesedge shows **Access denied** with options to go to the store or switch account.

![Access denied](screenshots/forbidden.png)

### 6.1.6 Working with tables

The tables in the Vendor Center and the administration console share the same tools:

- **Search**: type in the search box above the table; the list updates as you type.
- **Filter**: use the tabs or drop-down filters (for example order status, role or rating).
- **Sort**: click a column header to sort ascending, again for descending, and a third time to return to the default order. An arrow shows the current direction.
- **Rows per page** and the numbered page links at the bottom control paging.
- **Export CSV** downloads the rows you are currently looking at (same search, filters and order; up to 5,000 rows) as a spreadsheet file.

The page address contains the table settings, so you can bookmark or share a view and the browser's back button works as expected.

![A filtered and sorted table with the toolbar](screenshots/admin-orders-table.png)

---

## 6.2 Customer Guide

### 6.2.1 Browsing the catalogue

1. Open the home page. It shows the department bar (with **Services** and **More** for the remaining departments), a category list beside the main banner, **Shop by category** tiles, **Hire an engineer** (featured services) and the product rails **Featured products**, **Price drops**, **Best sellers** and **New in stock**.
2. Click a category (for example **Laptops & Computers**) to see all of its products, including those in its sub-categories.

![Home page](screenshots/home.png)

![Category page](screenshots/category-page.png)

### 6.2.2 Searching, filtering and sorting

1. Type into the search box in the header (**Search phones, laptops, Arduino…**) and press Enter. Agatesedge lists products whose name, summary, brand or category contains every word you typed.
2. Narrow the results with the filter panel: **Brand**, **Price (₦)** minimum and maximum, **Condition** (New, Refurbished, Used), **Customer rating** and in-stock items only. Use **Clear** to remove the filters.
3. Choose a sort order: Best match, Best selling, Newest, Price: low to high, Price: high to low, or Top rated.
4. Use the page links at the bottom (24 products per page).

![Search results](screenshots/search-results.png)

![Filtered catalogue](screenshots/catalog-filters.png)

### 6.2.3 Viewing a product

Click a product card to open its page (the product image glides from the card into the page). It shows the image gallery, the price (with the original price struck through when discounted), condition and warranty, a **Quantity** selector with **Add to cart** and **Buy now**, **Save to wishlist**, the delivery fee and the buyer-protection note, and a **Sold by** card with **Visit store →**.

![Product page](screenshots/product-detail.png)

Further down are the **Description** and the **Specifications** table (for example RAM, storage, screen size and battery for phones), then **Customer reviews** with the rating distribution and any replies from the vendor, and **You may also like**.

![Description and specifications](screenshots/product-specs.png)

![Customer reviews](screenshots/product-reviews.png)

### 6.2.4 Visiting a vendor's store

Click **Visit store →** on a product page to open the vendor's store page (`/stores/<store>`). It shows the store's description, location, number of products and rating, and lists only that vendor's products, with the same filters and sorting.

![Vendor storefront](screenshots/vendor-storefront.png)

### 6.2.5 Using the wishlist

On a product page click **Save to wishlist**; the button changes to **Saved**. Open **Wishlist** from the account menu to see saved products. Click **Saved** again to remove a product.

![Wishlist](screenshots/wishlist.png)

### 6.2.6 Managing delivery addresses

1. Open **Addresses** from the account menu (the **Address book**).
2. Click **Add address** and enter **Full name**, **Phone number** (a Nigerian number such as `0803 123 4567`), **Street address**, **City / Town** and **State**. The first address you add becomes your **Default**.
3. Use **Edit** and **Delete** to change or remove addresses.

![Address book](screenshots/addresses.png)

### 6.2.7 Using the cart

1. On a product page choose a quantity and click **Add to cart** (or **Buy now** to go straight to the cart). You must be signed in.
2. Open the cart from the cart icon; the badge shows how many items it holds.
3. Change quantities or click **Remove**. A product can be bought in quantities of up to 10, limited by stock.
4. When your cart contains items from several sellers, the cart explains that each seller ships separately but you pay once.
5. If an item has become unavailable or short of stock, it is highlighted; fix it before checking out.
6. Click **Proceed to checkout**.

![Your cart](screenshots/cart.png)

### 6.2.8 Checking out

1. Under **Delivery address** choose an address, or click **Add address** to add one.
2. Review **Shipments**: items are grouped as "Shipment 1 · <store>", "Shipment 2 · <store>" and so on, because each vendor ships separately. Each shipment has its own delivery fee (₦2,500 in the demo data, free when that vendor's subtotal reaches ₦500,000).
3. Optionally add **Order notes (optional)**, such as delivery instructions.
4. Check the **Payment** summary (subtotal, delivery, total) and click **Pay ₦…**.

Orders above ₦20,000,000 are not accepted; split such purchases into smaller orders.

![Checkout](screenshots/checkout.png)

### 6.2.9 Paying

**With Flutterwave** (when the system is connected to Flutterwave), you are taken to Flutterwave's secure payment page, where you pay by card, bank transfer or USSD. In Flutterwave's test mode, use the test cards listed on Flutterwave's official Testing page (https://developer.flutterwave.com/docs/testing). Agatesedge never sees your card details. After paying, Flutterwave returns you to Agatesedge, which confirms the payment with Flutterwave.

**With the offline simulator** (demonstration mode, `PAYMENTS_SIMULATED=true`), the checkout page shows a **Test mode** note and **Pay ₦…** opens the **Simulated payment gateway** page. Choose **Pay now (successful)**, **Simulate failed payment** or **Cancel and return to store**. The simulator returns you exactly as Flutterwave would.

![Simulated payment gateway](screenshots/payment-simulator.png)

### 6.2.10 Payment result

- **Payment successful!**: the order is confirmed, purchased items are removed from your cart and a confirmation email is sent. Click **View order** or **Continue shopping**. If an item sold out while you were paying, that vendor's part of the order is cancelled and refunded, and the page says so.
- **Payment failed**: no money was taken. Click **Try payment again**.
- **Payment cancelled**: you left the payment page; you can pay later from the order page.
- **Confirming your payment…**: the confirmation has not arrived yet; click **Check again** after a moment. If the payment completes later, Agatesedge confirms it automatically.

![Payment successful](screenshots/checkout-result.png)

### 6.2.11 Tracking orders

1. Open **My orders** from the account menu to see your orders, newest first, with their status. Click **View details →**.
2. The order page shows each shipment separately ("Shipment 1 · <store>") with its items, status, the carrier and tracking number once shipped ("Carrier: … · Tracking no. …"), and a time-stamped timeline.
3. An unpaid order shows **Awaiting payment** (or **Your last payment attempt failed**) with **Pay ₦…** and **Cancel order**.

![My orders](screenshots/orders-list.png)

![Order tracking](screenshots/order-detail-tracking.png)

### 6.2.12 Confirming delivery

When a shipment has arrived, click **I've received this shipment** on the order page and confirm with **Yes, I received it**. Only confirm once you have the items: confirming starts the short hold period after which the seller is paid.

![Confirm you received this shipment](screenshots/confirm-delivery.png)

### 6.2.13 Writing a review

After a shipment is delivered, each of its items can be reviewed once:

1. Click **Write a review** next to the item.
2. Choose **Your rating** (1 to 5 stars), optionally add a **Headline (optional)**, and write **Your review** (at least 10 characters).
3. Click **Submit review**. The item then shows "Reviewed 5★" (with your rating) and the review appears on the product page.

![Writing a review](screenshots/write-review.png)

### 6.2.14 Profile

Open **Profile** to change your **Full name** (**Save changes**). The **Account type** card offers **Become a vendor** (customers), **Go to vendor dashboard** (vendors) or **Go to admin console** (administrators).

### 6.2.15 Finding an engineer

Agatesedge also lists installation, repair and maintenance services offered by approved engineers and firms.

1. Click **Services** in the department bar or **Hire an engineer** at the top of the page (or open `/services`).
2. Pick a category tile (for example **Solar & inverter installation**), or use the chips under the tiles. Narrow the list with **All states** (only providers who cover that state are shown) and the search box (service or provider name), then click **Search**.
3. Each card shows the provider, their location and experience, the price (**From ₦…**, a fixed price, or **Quote on request**) and their rating and completed jobs.

![Services directory](screenshots/services-list.png)

### 6.2.16 Sending a service request

1. Open a service. The page shows the price, **Typical duration**, the states it **Covers**, a description, **How it works**, reviews and the provider's profile (experience, qualifications and jobs completed on Agatesedge).
2. If you are not signed in, click **Sign in to request**.
3. In **Request …**, describe the job in **What do you need done?**, check **Address**, **City / area**, **State** (only the states the provider covers) and **Phone** (filled from your default address), optionally choose a **Preferred date**, and click **Send request**.
4. You are taken to the request page with the message **Request sent to …**. The provider is notified straight away.

Nothing is paid on Agatesedge for services: you agree the price in the provider's quote and pay the provider directly when the work is done. You can have one open request per service; a provider only accepts requests from the states they cover.

![Service page with the request form](screenshots/service-detail.png)

### 6.2.17 Quotes, messages and booking

Open **My account › Service requests** to see your requests and their status (**Awaiting quote**, **Quote sent**, **Booked**, **Completed**, **Declined** or **Cancelled**). On a request page:

- The progress bar shows **Requested**, **Quoted**, **Booked** and **Completed**.
- **Messages** is a conversation with the provider. Type in the box and press the send button; the provider is notified. Quotes also appear in the conversation.
- When a quote arrives, the **Quote from …** card shows the price, the proposed date and the provider's note. Ask questions in **Messages** if needed (the provider can send a revised quote), then click **Accept quote** and confirm. The provider's phone number and email then appear on the right so you can arrange the visit.
- **Cancel request** (with a reason) withdraws the request at any time before the job is completed.

![A request with a quote](screenshots/customer-service-request.png)

### 6.2.18 Reviewing a completed job

When the provider marks the job as completed, the request page shows **Review this job**. Choose a rating, write **Your review** (at least 10 characters) and click **Post review**. Each job can be reviewed once; the review appears on the service page and counts towards its rating.

---

## 6.3 Vendor Guide

### 6.3.1 Applying to sell

1. Sign in (or create an account) and click **Sell on Agatesedge** in the header or account menu (or open `/sell`).
2. Fill in **Store details** (**Store name**, **CAC registration no. (optional)**, **What do you sell?**) and **Contact & location** (**Business email**, **Phone number**, **Business address**, **City**, **State**).
3. Under **Payout bank account**, choose your **Bank**, enter your 10-digit **Account number (NUBAN)** and click **Verify**. Agatesedge shows the **Account name** registered with the bank; check it is yours, because payouts are only sent to this account.
4. Click **Submit application**. Administrators are notified.

![Vendor application](screenshots/sell-apply.png)

### 6.3.2 Waiting for approval

While your application is reviewed, `/sell` shows **Application under review**. You receive a notification and an email when an administrator decides:

- **Approved**: your account becomes a vendor account. Click **Open vendor dashboard** (you may need to reload the page).
- **Not approved**: the page shows **Your previous application was not approved** with the reason. Correct the details and submit again.

If an approved store is later suspended (for example after a policy violation), `/sell` shows **Your store is suspended** with the reason, and your products are hidden until an administrator reinstates the store.

![Application under review](screenshots/sell-pending.png)

### 6.3.3 Vendor dashboard

The Vendor Center has a sidebar (**Dashboard**; Catalog: **Products**, **Inventory**, **Reviews**; Sales: **Orders**, **Earnings**, **Payouts**; Services: **My services**, **Service requests**; Store: **Store settings**; and **Visit storefront**) and a top bar with the theme button, notifications and your account.

The **Dashboard** greets you ("Welcome back, …") and shows:

- **Gross sales**, **Available balance** (and the amount on hold), **Avg. order value** and **Rating**;
- an alert when orders are waiting to be shipped, with **Open the order queue**, and an alert when new service requests are waiting for a quote, with **Reply to customers**;
- **Sales — last 30 days**, **Top products** and **Recent orders** (**View all**);
- **Inventory health** (live products, low or out of stock) with **Restock items**.

Use **View storefront** to see your public store and **Add product** to list a new product.

![Vendor dashboard](screenshots/vendor-dashboard.png)

![Vendor dashboard in the dark theme](screenshots/vendor-dashboard-dark.png)

### 6.3.4 Products

**Products** lists your catalogue with status tabs (for example live, pending review, drafts), a search box (**Search name or SKU**), sortable columns (Product, Category, Price, Stock, Sold, Status, Updated) and **Export CSV**.

![Products](screenshots/vendor-products.png)

To add a product, click **Add product** (**Add a product**):

1. **Basic information**: **Product name**, **Category**, **Brand** (or "No brand / generic"), **Short summary** and **Full description** (at least 20 characters).
2. **Specifications**: after you choose a category, the fields defined for it appear (for example RAM, Storage, Screen size, Battery, Operating system for smartphones). Fields with a list must use one of its options.
3. **Images**: **Click to add images** and add one to six images (JPG, PNG, WebP or GIF, up to 4 MB each). The first image is the cover.
4. **Pricing & stock**: **Selling price (₦)**, optional **Compare-at price (₦)** (the original price, which must be higher), **Stock**, **Low-stock alert**, optional **SKU** (unique in your store), **Condition** and **Warranty (months)**. Prices are limited to ₦20,000,000.
5. Click **Submit for review**, or **Save as draft** to finish later.

An administrator checks new products before they go live (unless automatic approval is on); you are notified of the decision. On a product's page you can **View in store**, **Archive** it (hide it while keeping its history) or **Delete** it (only if it was never ordered). Editing a live product and clicking **Save changes** publishes the change immediately; editing a draft, rejected or archived product offers **Save & submit for review**.

![Add a product](screenshots/vendor-product-form.png)

### 6.3.5 Inventory

**Inventory** lists stock levels (Product, SKU, Status, Price, Alert at, In stock). Change a **Stock quantity** and click **Save stock**. Switch between **All products** and the low-stock view to see items at or below their alert level.

![Inventory](screenshots/vendor-inventory.png)

### 6.3.6 Fulfilling orders

When a customer pays, you receive a **New order received** notification. Only paid orders appear in your queue.

1. Open **Orders**. Use the tabs (**All**, **To ship**, **Shipped**, **Delivered**, **Cancelled**), **Search order number**, sortable columns and **Export CSV**.
2. Click **Fulfil** on an order that is ready to ship. The order page shows **Ready to ship**, **Items to ship**, **Ship to** (address and phone), any customer note, and your **Earnings** for the order (products, delivery fee, commission and **You receive**).
3. Pack the items and hand them to a courier. Click **Mark as shipped**, choose the **Courier** (GIG Logistics, DHL, Kwik Delivery, Sendbox, FedEx or Own dispatch rider), enter the **Tracking number** and click **Confirm shipment**. The customer is notified.
4. The customer confirms receipt. You can also click **Mark as delivered** and confirm with **Mark delivered** once the courier confirms delivery.
5. If you cannot fulfil an order, click **Cancel order** before shipping and give a reason. Stock is restored and the customer is refunded by the platform. Shipped orders cannot be cancelled.

![Orders](screenshots/vendor-orders.png)

![Order ready to ship](screenshots/vendor-order-detail.png)

![Mark as shipped](screenshots/vendor-ship-dialog.png)

### 6.3.7 Earnings and the hold period

**Earnings** shows **Available to withdraw**, **On hold**, **Lifetime net earnings** and **Paid out**, and every entry in your earnings ledger (Date, Type, Description, Availability, Amount), with a **Type** filter and **Export CSV**:

| Entry | Meaning |
|---|---|
| Sale | Your products' subtotal plus the delivery fee for a paid order |
| Commission | The marketplace's commission on the products' subtotal (10 % by default; your rate may differ), shown as a deduction |
| Reversal | Cancels the sale and commission of a cancelled order |
| Payout | Money reserved for a withdrawal you requested |
| Payout returned | Money returned when a payout is rejected or fails |
| Adjustment | A manual correction (reserved; not currently used) |

Earnings are **Held until delivery**, then for a short hold period (3 days by default), after which they become available. Click **Withdraw funds** to go to payouts.

![Earnings](screenshots/vendor-earnings.png)

### 6.3.8 Requesting a payout

1. Open **Payouts**.
2. Under **Request a payout**, enter the **Amount (₦)**: at least the minimum payout (₦5,000 by default), no more than your available balance, and at most ₦20,000,000.
3. Click **Request payout**. The amount is reserved immediately and appears in **Payout history** as requested.
4. When an administrator pays it, the status becomes paid and you receive an email. If it is rejected or the transfer fails, the amount returns to your available balance and the reason is shown in the **Note** column.

The **Payout account** card shows where money is sent; use **Change bank details** to update it.

![Payouts](screenshots/vendor-payouts.png)

### 6.3.9 Replying to reviews

**Reviews** lists what customers wrote about your products (filter by rating). Click **Reply to review**, write **Your public reply** and click **Post reply**; the reply appears under the review on the product page. Reviews hidden by an administrator are marked **Hidden by admin**.

![Reviews](screenshots/vendor-reviews.png)

### 6.3.10 Store settings

**Store settings** has two parts:

- **Store profile**: **Store name**, **Logo (optional)**, **About your store**, **Business email**, **Phone**, **Business address**, **City**, **State**, and for engineers **Years of experience** and **Qualifications and licences** (shown on your services and store page); click **Save profile**.
- **Payout bank account**: choose the bank, enter the account number, click **Verify**, then **Update bank account**. The account name is checked with the bank before it is saved.

The **Fees** card shows the commission and payout rules that apply to your store.

![Store settings](screenshots/vendor-settings.png)

### 6.3.11 Offering services

Engineers, technicians and installation firms use the same approved store to offer their work. A store can sell products, offer services, or both.

1. Open **My services** and click **Offer a service**.
2. Under **The service**, enter a **Title**, choose a **Category**, and write a **Short summary** (shown on the card) and a **Full description** (what is included, what the customer should prepare, your workmanship warranty). Optionally add a **Typical duration**.
3. Under **Pricing**, choose **How do you price it?**: **Fixed price** or **Starting price** (enter the price and optionally **Per (optional)**, for example "per point"), or **Quote after assessment** (customers see "Quote on request").
4. Under **States you cover**, tick every state you work in (**Select all** and **Clear** help). Customers elsewhere cannot request the service.
5. Click **Publish service**. The service is live immediately.

**My services** lists your services with their price, open requests, jobs done, rating and status. Click **Edit** to change a service, **Pause** to hide it for a while (**Resume** to show it again) or **Delete** it (only possible before any customer has requested it). A service **Suspended by Agatesedge** shows the administrator's reason and cannot be resumed by you.

### 6.3.12 Answering service requests

New requests trigger a notification and an email. **Service requests** lists them with tabs (**New**, **Quoted**, **Booked**, **Completed**, **Declined**, **Cancelled**) and a search box. Click **Reply** on a new request.

The request page shows **The job**, the customer's preferred date, and the **Customer** card with their address, phone number and email.

- **Messages**: ask for photos, measurements or access details before quoting; the customer is notified.
- **Send quote**: enter the **Price for the job (₦)**, an optional **Proposed date** and a **Message to the customer**, then **Send quote**. The quote also appears in the conversation. Until the customer accepts, **Revise quote** sends an updated price.
- **Decline**: turn the request down with a reason (before it is booked).
- When the customer accepts, the request becomes **Booked** and they can see your phone number. Call them to confirm the visit, do the job and collect payment directly.
- **Mark as completed** once the work is done; the customer is asked to review it. **Cancel job** (with a reason) is available while a job is booked.

![A new service request](screenshots/vendor-service-request.png)

---

## 6.4 Administrator Guide

Sign in as `admin@demo.test` to open the administration console at `/admin`. The sidebar contains Overview: **Dashboard**; Marketplace: **Vendors**, **Products**, **Services**, **Categories**, **Brands**, **Reviews**; Sales: **Orders**, **Payouts**; Platform: **Users**, **Settings**, **Audit log**.

### 6.4.1 Dashboard

**Marketplace overview** shows **GMV**, **Commission earned**, **Paid orders**, **Customers** and **Active vendors**; an **Action needed** panel with **Vendor applications**, **Products to review**, **Payout requests** and **Refunds required**; **Sales — last 30 days**; **Top vendors**; **Sales by category**; **Recent orders**; and **Recent admin activity**. **All orders** and **Platform settings** are shortcuts.

![Admin dashboard](screenshots/admin-dashboard.png)

![Admin dashboard in the dark theme](screenshots/admin-dashboard-dark.png)

### 6.4.2 Vendors

1. Open **Vendors**. Filter by status (for example pending), search by **Store name or email**, sort the columns, or **Export CSV**.
2. Click **Review** on an application (or **Manage** on a store) to see the **Business information**, the **Payout bank account** verified with the bank, **Recent payouts**, the vendor's **Wallet** and the **Owner account**.
3. For a pending application click **Approve** and confirm **Approve vendor**, or click **Reject**, give a reason and confirm **Reject application**. The applicant is notified and may re-apply after a rejection.
4. For an approved store, **Suspend store** (with a reason) hides all its products and blocks payouts; **Reinstate store** reverses it.
5. Under **Commission**, enter a **Custom commission (%)** and click **Save commission**, or **Reset to platform default**. The rate applies to new orders.

![Vendors](screenshots/admin-vendors.png)

![Vendor application](screenshots/admin-vendor-detail.png)

### 6.4.3 Products

1. Open **Products** and filter by status (for example pending review); search by **Product or store name**.
2. Click **Approve** to publish a product, or **Reject** to send it back with a reason (**Reject product**); the vendor sees the reason and can resubmit.
3. Click the star in the **Featured** column to feature a live product in the home page's **Featured products** (or remove it).
4. Click a product (or **View**) to see its images, description, specifications, pricing and inventory, vendor and performance. On a live product, **Take down** removes it from the shop with a reason (**Take down listing**); **Feature** / **Unfeature** and **View on store** are also available.

Only products waiting for review (or previously rejected) can be approved, and only waiting or live products can be rejected.

![Product moderation](screenshots/admin-products.png)

![Product detail](screenshots/admin-product-detail.png)

![Rejecting a product](screenshots/admin-reject-dialog.png)

### 6.4.4 Categories and brands

**Categories.** Use **New category** to create one: **Name**, **Description**, **Icon** (an icon name such as `Smartphone`), **Sort order**, **Parent category** ("None (top-level)", only two levels are allowed), **Spec template (JSON)** and **Active**; click **Create category**. Use **Edit** (**Save changes**) to change a category. A category with products or sub-categories cannot be deleted ("Cannot delete"); make it inactive instead.

The specification template is a JSON list of the fields vendors fill in, for example:

```json
[
  { "key": "ram", "label": "RAM", "type": "select", "options": ["4GB", "8GB", "16GB"] },
  { "key": "screenSize", "label": "Screen size", "type": "number", "unit": "inches" },
  { "key": "camera", "label": "Main camera", "type": "text" }
]
```

`type` is `text`, `number` or `select`; `options` lists the allowed values for `select`; `unit` is shown after the value on product pages.

![Categories](screenshots/admin-categories.png)

**Brands.** Enter a **Brand name** and click **Add brand**. Use **Rename** to change a brand (products keep it) and the delete button (**Delete brand**) to remove one.

![Brands](screenshots/admin-brands.png)

### 6.4.5 Orders, cancellations and refunds

1. Open **Orders**. Search by order number, customer name or email, filter by **Status** or **Refunds required**, sort the columns, or **Export CSV**.
2. Click an order number to see the **Customer**, **Shipping address**, **Totals** (items subtotal, shipping, customer paid, platform commission, refund due), the **Payments** and each shipment with its timeline and vendor ledger entries.
3. Shipment actions: **Cancel shipment** (before shipping, with a reason: stock is restored, the vendor's earnings are reversed and the shipment is marked **Refund required**) and **Mark delivered**.
4. Payment action: **Re-verify** asks Flutterwave for the true status of a pending payment (for example when its notification was missed) and completes the order if it was paid.
5. **Refunds.** Agatesedge records refunds but does not send them. Refund the customer from the Flutterwave dashboard, then click **Mark refund processed** on the shipment. The action is recorded in the audit log.

![Orders](screenshots/admin-orders.png)

![Order detail](screenshots/admin-order-detail.png)

### 6.4.6 Payouts

1. Open **Payouts** and filter by requested payouts.
2. Check the vendor, amount and **Bank account**.
3. Pay it in one of two ways:
   - **Pay via Flutterwave**, then **Send transfer**: the money is sent through Flutterwave Transfers. The payout shows processing until Flutterwave confirms, then paid (or failed, in which case the funds return to the vendor).
   - **Mark paid manually**, then **Mark as paid**: when the money was sent outside Agatesedge (for example when Transfers are not enabled on the Flutterwave test account).
4. Or click **Reject**, give a reason and confirm **Reject payout**; the funds return to the vendor's balance.

![Payouts](screenshots/admin-payouts.png)

### 6.4.7 Users

Open **Users** to search by **Name or email** and filter by **Role**.

- **Change role**: choose customer, vendor or admin and click **Save**. The vendor role can only be given to a user whose store is approved, and you cannot change your own role.
- **Ban** a user with a reason (**Ban user**): they are signed out everywhere and cannot sign in. If they own an approved store, the store is **suspended** too. **Unban** restores the account; reinstate the store separately on the vendor's page. Administrators cannot be banned, and you cannot ban yourself.

![Users](screenshots/admin-users.png)

### 6.4.8 Reviews

Open **Reviews** to see all reviews (filter by rating or visibility). Click **Hide** to remove an abusive or off-topic review from the shop; hidden reviews no longer count towards ratings. **Unhide** restores it.

![Review moderation](screenshots/admin-reviews.png)

### 6.4.9 Platform settings

Open **Settings** (**Platform settings**) and click **Save settings** after changes:

| Setting | Effect | Demo value |
|---|---|---|
| **Default commission (%)** | Commission on product subtotals for new orders (0–50 %) | 10 % |
| **Flat shipping fee** | Delivery fee per vendor shipment | ₦2,500 |
| **Free shipping threshold** | Vendor subtotal at which delivery is free (empty = no free shipping) | ₦500,000 |
| **Hold period (days)** | Days after delivery before vendor earnings become available (0–60) | 3 |
| **Minimum payout** | Smallest amount a vendor can withdraw | ₦5,000 |
| **Auto-approve new products** | Publish submitted products without review | Off |

Changes apply to new orders, payouts and product submissions, and every change is recorded in the audit log with the previous values.

![Settings](screenshots/admin-settings.png)

### 6.4.10 Audit log

**Audit log** lists every administrative and money-moving action, newest first: **Time**, **Actor** (or **System**), **Action** (for example `vendor.approve`, `product.reject`, `payout.paid`, `user.ban`, `settings.update`, `service.suspend`), **Entity** and **Details**. Filter by **Action**, sort the columns or **Export CSV**.

![Audit log](screenshots/admin-audit-log.png)

### 6.4.11 Services

**Services** has two tabs:

- **Listings**: every service with its provider, price, number of requests, jobs done and status. Filter by **Live**, **Paused** or **Suspended** and search by service or provider. **Suspend** hides a service from customers; enter a reason, which the provider is shown and notified of. **Reinstate** makes a suspended service live again. Both actions are recorded in the audit log. Open requests are not affected by a suspension.
- **Requests**: every service request with its reference, service, provider, customer, location, date, quote and status (with the reason for declined and cancelled requests), filtered by status. This view is for oversight; administrators do not change requests.

Services are not paid through Agatesedge, so they do not appear in orders, payouts or the vendor ledger.

![Services in the administration console](screenshots/admin-services.png)

---

## 6.5 Troubleshooting

| Problem | Explanation and solution |
|---|---|
| "Please fix the highlighted items before checking out." | An item is no longer available or has less stock than requested. Adjust or remove it in the cart. |
| "Confirming your payment…" after paying | The confirmation from Flutterwave has not arrived yet. Click **Check again** after a moment; administrators can use **Re-verify**. |
| "You cannot buy your own product" | Vendors cannot buy from their own store. |
| Sent to `/sell` when opening the Vendor Center | Your store is not approved yet or has been suspended; `/sell` shows the status and reason. |
| "We could not verify this bank account. Check the number and bank." | The account number does not match the selected bank. |
| "Amount exceeds your available balance" | Earnings are still on hold (awaiting delivery or within the hold period), or funds are reserved by another payout request. |
| "Orders are limited to ₦20,000,000…" | Split the purchase into smaller orders. |
| "… doesn't work in <state>. Choose a provider who covers your state." | The provider does not cover the state you chose. Filter `/services` by your state to find one who does. |
| "You already have an open request for this service (SR-…)." | Continue in the existing request under **My account › Service requests**, or cancel it first. |
| "Customers have requested this service, so it can't be deleted. Pause it instead." | Services with requests are kept for the customers' records; use **Pause**. |
| "This request is closed, so new messages can't be sent." | Declined and cancelled requests are read-only. Send a new request if you still need the job done. |
| Emails do not arrive | In local development, emails are captured by Mailpit at http://localhost:8025. |
