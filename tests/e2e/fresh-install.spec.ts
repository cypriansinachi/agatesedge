/**
 * "Day one" journey on a FRESH, bootstrapped database — exactly what a new
 * Vercel deployment looks like (no demo data, one admin from ADMIN_EMAIL).
 *
 * Run with: bash scripts/e2e-fresh-install.sh
 * (creates an empty database, runs the Vercel build steps, starts the
 * production server and runs this file with the `fresh` Playwright project).
 */
import path from "node:path";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3001";
const ADMIN_EMAIL = process.env.FRESH_ADMIN_EMAIL ?? "owner@agatesedge.test";
const ADMIN_PASSWORD = process.env.FRESH_ADMIN_PASSWORD ?? "ChangeMe-2026!";
const WEBHOOK_HASH = process.env.FLW_SECRET_HASH ?? "fresh-install-hash";
const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";
const PASSWORD = "Fresh-Install-2026";

const run = Date.now().toString(36);
const vendorEmail = `seller-${run}@example.test`;
const customerEmail = `buyer-${run}@example.test`;
const storeName = `Ikeja Cable Hub ${run}`;
const productName = `Coleman 2.5mm Cable 100m ${run}`;

let txRef = "";
let orderUrl = "";

test.describe.configure({ mode: "serial" });

const visible = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

async function newSession(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: BASE });
  return { context, page: await context.newPage() };
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/sign-in/, { timeout: 30_000 });
}

async function signUp(page: Page, name: string, email: string, next?: string) {
  await page.goto(next ? `/sign-up?next=${encodeURIComponent(next)}` : "/sign-up");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/\/sign-up/, { timeout: 30_000 });
}

async function mailSubjects(to: string): Promise<string[]> {
  const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
  if (!res.ok) return [];
  const body = (await res.json()) as { messages?: Array<{ Subject: string }> };
  return (body.messages ?? []).map((m) => m.Subject);
}

test("a fresh deployment is healthy and starts with an empty catalogue", async ({ request }) => {
  const res = await request.get(`${BASE}/api/health`);
  expect(res.status()).toBe(200);
  const health = await res.json();
  expect(health.database).toBe("ok");
  expect(health.counts.categories).toBeGreaterThanOrEqual(40);

  const home = await request.get(`${BASE}/`);
  expect(home.status()).toBe(200);
});

test("the bootstrapped administrator signs in and configures the platform", async ({ browser }) => {
  const { context, page } = await newSession(browser);
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page).toHaveURL(/\/admin/);
  await page.goto("/admin/settings");
  // Release vendor earnings immediately so the payout step can run in this test.
  await page.getByLabel("Hold period (days)").fill("0");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(visible(page, "Settings saved")).toBeVisible();
  await context.close();
});

test("a new seller registers and applies to open a store", async ({ browser }) => {
  const { context, page } = await newSession(browser);
  await signUp(page, "Emeka Okonkwo", vendorEmail, "/sell");
  await page.goto("/sell");
  await page.getByLabel("Store name").fill(storeName);
  await page.getByLabel("What do you sell?").fill("Electrical cables, sockets and breakers for contractors.");
  await page.getByLabel("Business email").fill(vendorEmail);
  await page.getByLabel("Phone number").fill("08031234599");
  await page.getByLabel("Business address").fill("12 Ladipo Street, Mushin");
  await page.getByLabel("City").fill("Lagos");
  await page.getByLabel("State").selectOption("Lagos");
  await page.getByLabel("Bank").selectOption({ label: "Guaranty Trust Bank" });
  await page.getByLabel("Account number (NUBAN)").fill("0123456789");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(visible(page, /Account name:/)).toBeVisible();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(visible(page, "Application under review")).toBeVisible({ timeout: 30_000 });
  await context.close();
});

test("the administrator approves the store and the seller lists a product", async ({ browser }) => {
  const admin = await newSession(browser);
  await signIn(admin.page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await admin.page.goto("/admin/vendors?status=PENDING");
  await admin.page.getByRole("link", { name: storeName }).first().click();
  await admin.page.getByRole("button", { name: "Approve" }).click();
  await admin.page.getByRole("dialog").getByRole("button", { name: "Approve vendor" }).click();
  await expect(visible(admin.page, "Vendor approved")).toBeVisible();

  const seller = await newSession(browser);
  await signIn(seller.page, vendorEmail, PASSWORD);
  await seller.page.goto("/vendor/products/new");
  await seller.page.getByLabel("Product name").fill(productName);
  await seller.page.getByLabel("Category").selectOption({ label: "Cables & Wires" });
  await seller.page.getByLabel("Full description").fill("Pure copper 2.5mm single core cable for socket circuits. SONCAP certified.");
  await seller.page.getByLabel("Selling price (₦)").fill("78000");
  await seller.page.locator("#stockQty").fill("20");
  await seller.page.getByLabel("Voltage").selectOption("450/750V");
  await seller.page
    .locator('input[type="file"][name="images"]')
    .setInputFiles(path.join(__dirname, "fixtures", "product.png"));
  await seller.page.getByRole("button", { name: "Submit for review" }).click();
  await expect(seller.page).toHaveURL(/\/vendor\/products\/.+\?created=1/, { timeout: 30_000 });
  await expect(visible(seller.page, "submitted for review")).toBeVisible();

  // Moderation: the product becomes visible only after approval.
  await admin.page.goto("/admin/products?status=PENDING_REVIEW");
  await admin.page.getByRole("row", { name: new RegExp(run) }).getByRole("button", { name: "Approve" }).click();
  await expect(visible(admin.page, "Product approved and live")).toBeVisible();

  await admin.context.close();
  await seller.context.close();
});

test("a new customer finds the product, pays and the uploaded photo is served", async ({ browser }) => {
  const { context, page } = await newSession(browser);
  await page.goto(`/products?q=${encodeURIComponent(run)}`);
  await page.getByRole("link", { name: new RegExp(productName) }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(productName);

  // The uploaded product photo must load from storage in production mode.
  const imgSrc = await page.locator("main img").first().getAttribute("src");
  expect(imgSrc).toBeTruthy();
  const imgRes = await page.request.get(new URL(imgSrc!, BASE).toString());
  expect(imgRes.status(), `product image ${imgSrc}`).toBe(200);

  await signUp(page, "Ada Nwosu", customerEmail, page.url().replace(BASE, ""));
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(visible(page, "Added to cart")).toBeVisible();
  await page.goto("/cart");
  await page.getByRole("link", { name: "Proceed to checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);

  await page.getByRole("button", { name: "Add address" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("Ada Nwosu");
  await dialog.getByLabel("Phone number").fill("08055551234");
  await dialog.getByLabel("Street address").fill("7 Admiralty Way, Lekki Phase 1");
  await dialog.getByLabel("City / Town").fill("Lekki");
  await dialog.getByLabel("State").selectOption("Lagos");
  await dialog.getByRole("button", { name: "Save address" }).click();
  await expect(visible(page, "Address saved")).toBeVisible();
  await expect(page.locator('input[name="addressId"]').first()).toBeChecked();

  await page.getByRole("button", { name: /^Pay ₦/ }).click();
  await expect(page).toHaveURL(/\/checkout\/simulate/, { timeout: 30_000 });
  await page.getByRole("link", { name: "Pay now (successful)" }).click();
  await expect(page.getByRole("heading", { name: "Payment successful!" })).toBeVisible({ timeout: 30_000 });

  await page.getByRole("link", { name: "View order" }).click();
  await expect(page).toHaveURL(/\/account\/orders\//);
  orderUrl = page.url().replace(BASE, "");
  txRef = (await page.locator(".font-mono").filter({ hasText: /^AE-/ }).first().textContent())?.trim() ?? "";
  expect(txRef).toMatch(/^AE-\d{6}-[A-Z0-9]+-[A-Z0-9]+$/);
  await context.close();
});

test("the Flutterwave webhook is authenticated and replays are harmless", async ({ request }) => {
  const body = { event: "charge.completed", data: { id: `sim_ok_${txRef}`, tx_ref: txRef, status: "successful" } };
  const forged = await request.post(`${BASE}/api/webhooks/flutterwave`, { data: body, headers: { "verif-hash": "wrong" } });
  expect(forged.status()).toBe(401);
  const replay = await request.post(`${BASE}/api/webhooks/flutterwave`, { data: body, headers: { "verif-hash": WEBHOOK_HASH } });
  expect(replay.status()).toBe(200);
  expect((await replay.json()).result).toBe("already_paid");
});

test("the seller ships, the customer confirms delivery and leaves a review", async ({ browser }) => {
  const seller = await newSession(browser);
  await signIn(seller.page, vendorEmail, PASSWORD);
  await seller.page.goto("/vendor/orders?status=PROCESSING");
  await seller.page.getByRole("link", { name: "Fulfil" }).first().click();
  await seller.page.getByRole("button", { name: "Mark as shipped" }).click();
  const dialog = seller.page.getByRole("dialog");
  await dialog.getByLabel("Courier").selectOption("GIG Logistics");
  await dialog.getByLabel("Tracking number").fill(`GIG-${run}`);
  await dialog.getByRole("button", { name: "Confirm shipment" }).click();
  await expect(visible(seller.page, `GIG-${run}`)).toBeVisible();
  await seller.context.close();

  const customer = await newSession(browser);
  await signIn(customer.page, customerEmail, PASSWORD);
  await customer.page.goto(orderUrl);
  await customer.page.getByRole("button", { name: /received this shipment/ }).click();
  await customer.page.getByRole("dialog").getByRole("button", { name: "Yes, I received it" }).click();
  await expect(visible(customer.page, "Thanks for confirming delivery!")).toBeVisible();

  await customer.page.getByRole("button", { name: "Write a review" }).click();
  const review = customer.page.getByRole("dialog");
  await review.getByRole("button", { name: "5 stars" }).click();
  await review.getByLabel("Your review").fill("Genuine copper cable, delivered quickly to my site. Recommended.");
  await review.getByRole("button", { name: "Submit review" }).click();
  await expect(visible(customer.page, "Review submitted")).toBeVisible();
  await customer.context.close();
});

test("the seller withdraws earnings and the administrator pays out", async ({ browser }) => {
  const seller = await newSession(browser);
  await signIn(seller.page, vendorEmail, PASSWORD);
  await seller.page.goto("/vendor/payouts");
  await seller.page.getByRole("button", { name: "Request payout" }).click();
  await expect(visible(seller.page, /Payout requested/)).toBeVisible();
  await seller.context.close();

  const admin = await newSession(browser);
  await signIn(admin.page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await admin.page.goto("/admin/payouts?status=REQUESTED");
  await admin.page.getByRole("button", { name: "Pay via Flutterwave" }).first().click();
  await admin.page.getByRole("dialog").getByRole("button", { name: "Send transfer" }).click();
  await expect(visible(admin.page, /Payout marked as paid|Transfer initiated/)).toBeVisible();
  await admin.context.close();
});

test("transactional emails were delivered", async () => {
  test.skip(!(await fetch(`${MAILPIT}/api/v1/messages`).then((r) => r.ok, () => false)), "Mailpit is not running");
  await expect.poll(async () => (await mailSubjects(customerEmail)).join(" | "), { timeout: 20_000 }).toMatch(/confirmed/);
  const customer = await mailSubjects(customerEmail);
  expect(customer.some((s) => /has shipped/.test(s))).toBe(true);
  const seller = await mailSubjects(vendorEmail);
  expect(seller.some((s) => /approved/i.test(s))).toBe(true);
  expect(seller.some((s) => /Payout .* sent/.test(s))).toBe(true);
});
