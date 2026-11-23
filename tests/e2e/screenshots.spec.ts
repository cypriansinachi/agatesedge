/**
 * Captures the screenshots used by docs/06-user-manual.md (Playwright project "docs",
 * 1440×900 viewport). Run against a freshly seeded database with PAYMENTS_SIMULATED=true:
 *
 *   pnpm db:seed
 *   pnpm exec playwright test --project=docs --reporter=line
 *   pnpm db:seed            # restore clean demo data afterwards
 *
 * The tests run in order and tell one story: browse, buy from two vendors, the vendor
 * ships, the customer confirms delivery and reviews, then the administrator's view.
 * A final block captures a few screens in dark mode.
 * Images are written to docs/screenshots/<name>.png.
 */
import path from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { signIn } from "./helpers";

const OUT = path.join(__dirname, "..", "..", "docs", "screenshots");

// Hide the Next.js dev indicator and transient toasts in every screenshot.
const SHOT_CSS = "nextjs-portal{display:none!important}[data-sonner-toaster]{display:none!important}";

test.describe.configure({ mode: "serial" });
// Light theme (the app default) and no entrance animations, for stable images.
test.use({ colorScheme: "light", reducedMotion: "reduce", actionTimeout: 30_000 });

/** Shared between the serial tests: the order placed in the customer journey. */
const story: { orderUrl?: string; orderNumber?: string } = {};

/** Visible-only locator helper (Next.js keeps previously visited pages mounted but hidden). */
const visible = (l: Locator) => l.filter({ visible: true }).first();

async function settle(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await expect(page.locator('[data-slot="skeleton"]').filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

async function shot(page: Page, name: string, opts: { fullPage?: boolean } = {}) {
  await settle(page);
  await page.screenshot({
    path: path.join(OUT, `${name}.png`),
    fullPage: opts.fullPage ?? false,
    animations: "disabled",
    style: SHOT_CSS,
  });
}

/** Waits for a page title: a real heading, or a card title rendered as exact text. */
async function heading(page: Page, name: string | RegExp) {
  const text = typeof name === "string" ? page.getByText(name, { exact: true }) : page.getByText(name);
  await expect(visible(page.getByRole("heading", { name }).or(text))).toBeVisible({ timeout: 30_000 });
}

async function scrollTo(page: Page, locator: Locator) {
  await visible(locator).scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -80));
}

/** Opens a product found by keyword search (navigates to the card's href directly). */
async function goProduct(page: Page, search: string, name: RegExp) {
  await page.goto(`/products?q=${encodeURIComponent(search)}`);
  const link = visible(page.locator("main").getByRole("link", { name }));
  const href = await link.getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);
  await expect(visible(page.getByRole("heading", { level: 1 }))).toHaveText(name, { timeout: 30_000 });
}

test.beforeEach(() => {
  test.setTimeout(900_000);
});

// ---------------------------------------------------------------------------
// Public pages
// ---------------------------------------------------------------------------

test("public storefront", async ({ page }) => {
  await page.goto("/");
  await heading(page, "Shop by category");
  await heading(page, "Featured products");
  await shot(page, "home");

  await page.goto("/sign-in");
  await heading(page, "Welcome back");
  await shot(page, "sign-in");

  await page.goto("/sign-up");
  await heading(page, "Create your account");
  await shot(page, "sign-up");

  await page.goto("/category/laptops-computers");
  await heading(page, "Laptops & Computers");
  await shot(page, "category-page");

  await page.goto("/products?q=oraimo");
  await expect(visible(page.getByText("“oraimo”"))).toBeVisible();
  await shot(page, "search-results");

  await page.goto("/products?brand=samsung&condition=NEW&stock=1&sort=price_asc");
  await heading(page, "Shop electronics");
  await shot(page, "catalog-filters");

  // Top-rated product, so the page shows reviews.
  await page.goto("/products?sort=rating&category=phones-tablets");
  await heading(page, "Shop electronics");
  await visible(page.locator('main a[href^="/products/"]')).click();
  await expect(page).toHaveURL(/\/products\/[^?]+$/);
  await expect(visible(page.getByRole("button", { name: "Add to cart" }))).toBeVisible();
  await shot(page, "product-detail");

  await scrollTo(page, page.getByRole("heading", { name: "Specifications" }));
  await shot(page, "product-specs");

  await scrollTo(page, page.getByRole("heading", { name: "Customer reviews" }));
  await shot(page, "product-reviews");

  await page.goto("/stores/gadget-hub-lagos");
  await heading(page, "Gadget Hub Lagos");
  await shot(page, "vendor-storefront");
});

// ---------------------------------------------------------------------------
// Customer: wishlist, addresses, cart, checkout and payment
// ---------------------------------------------------------------------------

test("customer purchase", async ({ page }) => {
  await signIn(page, "customer@demo.test");

  for (const [search, name] of [
    ["JBL Flip 6", /JBL Flip 6/],
    ["Anker PowerCore", /Anker PowerCore 26800mAh/],
  ] as const) {
    await goProduct(page, search, name);
    await visible(page.getByRole("button", { name: "Save to wishlist" })).click();
    await expect(visible(page.getByRole("button", { name: "Saved" }))).toBeVisible();
  }
  await page.goto("/account/wishlist");
  await heading(page, "Wishlist");
  await shot(page, "wishlist");

  await page.goto("/account/addresses");
  await heading(page, "Address book");
  await shot(page, "addresses");

  await goProduct(page, "Oraimo FreePods", /Oraimo FreePods 4/);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to cart").first()).toBeVisible();
  await goProduct(page, "ESP32 DevKit", /ESP32 DevKit/);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByText("Added to cart").first()).toBeVisible();

  await page.goto("/cart");
  await expect(visible(page.getByText("items from 2 sellers"))).toBeVisible();
  await shot(page, "cart");

  await page.getByRole("link", { name: "Proceed to checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(visible(page.getByText(/Shipment 2 ·/))).toBeVisible();
  await shot(page, "checkout");

  await page.getByRole("button", { name: /^Pay ₦/ }).click();
  await expect(page).toHaveURL(/\/checkout\/simulate/);
  await expect(visible(page.getByRole("link", { name: "Pay now (successful)" }))).toBeVisible();
  await shot(page, "payment-simulator");

  await page.getByRole("link", { name: "Pay now (successful)" }).click();
  await heading(page, "Payment successful!");
  await shot(page, "checkout-result");

  await page.getByRole("link", { name: "View order" }).click();
  await expect(page).toHaveURL(/\/account\/orders\/.+/);
  const title = await visible(page.getByRole("heading", { level: 1 })).textContent();
  story.orderUrl = new URL(page.url()).pathname;
  story.orderNumber = title?.match(/AE-[0-9]{6}-[A-Z0-9]+/)?.[0];
  expect(story.orderNumber).toBeTruthy();

  await page.goto("/account/orders");
  await heading(page, "My orders");
  await shot(page, "orders-list");
});

// ---------------------------------------------------------------------------
// Vendor center (Gadget Hub Lagos ships the order placed above)
// ---------------------------------------------------------------------------

test("vendor center", async ({ page }) => {
  await signIn(page, "vendor1@demo.test");
  await expect(visible(page.getByText("Gross sales"))).toBeVisible();
  await shot(page, "vendor-dashboard");

  await page.goto("/vendor/products");
  await heading(page, "Products");
  await shot(page, "vendor-products");

  await page.goto("/vendor/products/new");
  await heading(page, "Add a product");
  await page.getByLabel("Product name").fill("Samsung Galaxy A16 128GB");
  await page.getByLabel("Category").selectOption({ label: "Smartphones" });
  await page.getByLabel("Brand").selectOption({ label: "Samsung" });
  await expect(visible(page.getByLabel(/^RAM/))).toBeVisible();
  await shot(page, "vendor-product-form");

  await page.goto("/vendor/inventory");
  await heading(page, "Inventory");
  await shot(page, "vendor-inventory");

  await page.goto("/vendor/orders");
  await heading(page, "Orders");
  await shot(page, "vendor-orders");

  await page.goto(`/vendor/orders?q=${story.orderNumber}`);
  await visible(page.getByRole("link", { name: "Fulfil" })).click();
  await expect(page).toHaveURL(/\/vendor\/orders\/.+/);
  await expect(visible(page.getByText("Ready to ship"))).toBeVisible();
  await shot(page, "vendor-order-detail");

  await page.getByRole("button", { name: "Mark as shipped" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Courier").selectOption("GIG Logistics");
  await dialog.getByLabel("Tracking number").fill("GIG-2611-004218");
  await shot(page, "vendor-ship-dialog");
  await dialog.getByRole("button", { name: "Confirm shipment" }).click();
  await expect(visible(page.getByText("GIG-2611-004218"))).toBeVisible();

  await page.goto("/vendor/earnings");
  await heading(page, "Earnings");
  await shot(page, "vendor-earnings");

  await page.goto("/vendor/payouts");
  await heading(page, "Payouts");
  await shot(page, "vendor-payouts");

  await page.goto("/vendor/reviews");
  await heading(page, "Reviews");
  await shot(page, "vendor-reviews");

  await page.goto("/vendor/settings");
  await heading(page, "Store settings");
  await shot(page, "vendor-settings");
});

// ---------------------------------------------------------------------------
// Customer: tracking, delivery confirmation, review, notifications, selling
// ---------------------------------------------------------------------------

test("customer after shipping", async ({ page }) => {
  await signIn(page, "customer@demo.test");
  await page.goto(story.orderUrl!);
  await expect(visible(page.getByText("GIG-2611-004218"))).toBeVisible();
  await shot(page, "order-detail-tracking");

  await visible(page.getByRole("button", { name: "I've received this shipment" })).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await shot(page, "confirm-delivery");
  await page.getByRole("dialog").getByRole("button", { name: "Yes, I received it" }).click();

  await visible(page.getByRole("button", { name: "Write a review" })).click();
  const review = page.getByRole("dialog");
  await review.getByRole("button", { name: "5 stars" }).click();
  await review.getByLabel("Headline (optional)").fill("Genuine Oraimo, fast delivery");
  await review.getByLabel("Your review").fill("Sealed box, pairs instantly and the noise cancelling is very good. Arrived in Lekki in two days.");
  await shot(page, "write-review");
  await review.getByRole("button", { name: "Submit review" }).click();
  await expect(visible(page.getByText(/Reviewed 5★/))).toBeVisible();

  await page.goto("/account/notifications");
  await heading(page, "Notifications");
  await shot(page, "notifications");

  await page.goto("/admin");
  await heading(page, "Access denied");
  await shot(page, "forbidden");
});

test("customer selling", async ({ page }) => {
  await signIn(page, "customer@demo.test");
  await page.goto("/sell");
  await heading(page, "Vendor application");
  await page.locator("#storeName").fill("Chioma Gadgets");
  await page.locator("#bankCode").selectOption({ label: "Guaranty Trust Bank" });
  await page.locator("#accountNumber").fill("0123456789");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(visible(page.getByText(/TEST ACCOUNT 6789/))).toBeVisible();
  await shot(page, "sell-apply", { fullPage: true });

});

test("vendor applicant", async ({ page }) => {
  await signIn(page, "vendor5@demo.test");
  await page.goto("/sell");
  await expect(visible(page.getByText("Application under review"))).toBeVisible();
  await shot(page, "sell-pending");
});

// ---------------------------------------------------------------------------
// Administration console
// ---------------------------------------------------------------------------

test("admin console", async ({ page }) => {
  await signIn(page, "admin@demo.test");
  await heading(page, "Marketplace overview");
  await shot(page, "admin-dashboard");

  await page.goto("/admin/vendors");
  await heading(page, "Vendors");
  await shot(page, "admin-vendors");

  await page.goto("/admin/vendors?status=PENDING");
  await visible(page.getByRole("link", { name: "Sound & Vision Store" })).click();
  await expect(visible(page.getByRole("button", { name: "Approve" }))).toBeVisible();
  await shot(page, "admin-vendor-detail");

  await page.goto("/admin/products?status=PENDING_REVIEW");
  await heading(page, "Products");
  await shot(page, "admin-products");

  await visible(page.getByRole("link", { name: /Galaxy Z Flip6/ })).click();
  await expect(page).toHaveURL(/\/admin\/products\/.+/);
  await expect(visible(page.getByRole("button", { name: "Approve" }))).toBeVisible();
  await shot(page, "admin-product-detail");
  await visible(page.getByRole("button", { name: "Reject" })).click();
  await page.getByRole("dialog").getByRole("textbox").fill("Images are watermarked; please upload clean product photos.");
  await shot(page, "admin-reject-dialog");
  await page.keyboard.press("Escape");

  await page.goto("/admin/categories");
  await heading(page, "Categories");
  await shot(page, "admin-categories");

  await page.goto("/admin/brands");
  await heading(page, "Brands");
  await shot(page, "admin-brands");

  await page.goto("/admin/orders");
  await heading(page, "Orders");
  await shot(page, "admin-orders");

  // Filtered (status Paid), sorted (total, descending) view with the table toolbar.
  await page.goto("/admin/orders?status=PAID&sort=total&dir=desc&pageSize=10");
  await heading(page, "Orders");
  await expect(visible(page.locator('th[aria-sort="descending"]'))).toBeVisible();
  await shot(page, "admin-orders-table");

  if (story.orderNumber) {
    await page.goto(`/admin/orders?q=${story.orderNumber}`);
    await visible(page.getByRole("link", { name: story.orderNumber })).click();
  } else {
    await page.goto("/admin/orders");
    await visible(page.locator('main a[href^="/admin/orders/"]')).click();
  }
  await expect(page).toHaveURL(/\/admin\/orders\/.+/);
  await expect(visible(page.getByText("Shipments", { exact: true }))).toBeVisible();
  await shot(page, "admin-order-detail");

  await page.goto("/admin/payouts?status=REQUESTED");
  await heading(page, "Payouts");
  await shot(page, "admin-payouts");

  await page.goto("/admin/users");
  await heading(page, "Users");
  await shot(page, "admin-users");

  await page.goto("/admin/reviews");
  await heading(page, "Reviews");
  await shot(page, "admin-reviews");

  await page.goto("/admin/settings");
  await heading(page, "Platform settings");
  await shot(page, "admin-settings");

  await page.goto("/admin/audit-log");
  await heading(page, "Audit log");
  await shot(page, "admin-audit-log");
});

// ---------------------------------------------------------------------------
// Services (hire an engineer)
// ---------------------------------------------------------------------------

test("services", async ({ page }) => {
  await page.goto("/services");
  await heading(page, "Hire an engineer");
  await shot(page, "services-list");

  await signIn(page, "customer@demo.test");
  await page.goto("/services/electrical-safety-inspection-and-earthing-test");
  await expect(visible(page.getByRole("button", { name: "Send request" }))).toBeVisible({ timeout: 30_000 });
  await shot(page, "service-detail");

  await page.goto("/account/services");
  const quoted = visible(page.getByRole("link", { name: /House wiring and rewiring/ }));
  await page.goto((await quoted.getAttribute("href"))!);
  await heading(page, "Quote from Brightline Electrical Services");
  await shot(page, "customer-service-request");

  await page.context().clearCookies();
  await signIn(page, "vendor8@demo.test");
  await page.goto("/vendor/service-requests?status=REQUESTED");
  const reply = visible(page.getByRole("row", { name: /Tunde Bakare/ }).getByRole("link", { name: "Reply" }));
  await page.goto((await reply.getAttribute("href"))!);
  await heading(page, "Waiting for your reply");
  await shot(page, "vendor-service-request");

  await page.context().clearCookies();
  await signIn(page, "admin@demo.test");
  await page.goto("/admin/services");
  await heading(page, "Services");
  await shot(page, "admin-services");
});

// ---------------------------------------------------------------------------
// Dark mode
// ---------------------------------------------------------------------------

test.describe("dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("dark theme screens", async ({ page }) => {
    // Light is the default theme, so choose dark explicitly (as a user would).
    await page.addInitScript(() => window.localStorage.setItem("theme", "dark"));
    await page.goto("/");
    await heading(page, "Shop by category");
    await heading(page, "Featured products");
    await shot(page, "home-dark");

    await signIn(page, "vendor1@demo.test");
    await expect(visible(page.getByText("Gross sales"))).toBeVisible();
    await shot(page, "vendor-dashboard-dark");

    await page.context().clearCookies();
    await signIn(page, "admin@demo.test");
    await heading(page, "Marketplace overview");
    await shot(page, "admin-dashboard-dark");
  });
});
