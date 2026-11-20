import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

/** Parses "₦1,350,000" style cells into numbers. */
const naira = (text: string) => Number(text.replace(/[^\d.]/g, ""));

test.describe("Table data management", () => {
  test("admin sorts, searches and filters a table through the URL", async ({ page }) => {
    await signIn(page, "admin@demo.test");

    // Sort orders by total, descending then ascending
    await page.goto("/admin/orders");
    const totalHeader = page.getByRole("columnheader", { name: "Total" }).filter({ visible: true });
    await totalHeader.getByRole("link").click();
    await expect(page).toHaveURL(/sort=total&dir=asc/);
    await totalHeader.getByRole("link").click();
    await expect(page).toHaveURL(/sort=total&dir=desc/);
    await expect(totalHeader).toHaveAttribute("aria-sort", "descending");
    const totals = (await page.locator("tbody tr").filter({ visible: true }).locator("td:nth-child(4)").allTextContents()).map(naira);
    expect(totals.length).toBeGreaterThan(1);
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);

    // Live search (no submit button) and an enum filter combine in the URL
    await page.goto("/admin/users");
    await page.getByPlaceholder("Name or email").filter({ visible: true }).fill("demo.test");
    await expect(page).toHaveURL(/q=demo\.test/);
    await page.getByLabel("Role", { exact: true }).filter({ visible: true }).selectOption("vendor");
    await expect(page).toHaveURL(/role=vendor/);
    const roles = page.locator("tbody tr").filter({ visible: true });
    await expect(roles.first()).toBeVisible();
    for (const row of await roles.all()) await expect(row).toContainText(/vendor/i);
  });

  test("CSV export follows the current view and is role-protected", async ({ page, browser }) => {
    await signIn(page, "vendor1@demo.test");
    const res = await page.request.get("/api/export/vendor-products?sort=price&dir=desc");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    expect(res.headers()["content-disposition"]).toMatch(/attachment; filename="agatesedge-vendor-products-/);
    const lines = (await res.text()).replace(/^\uFEFF/, "").trim().split("\r\n");
    expect(lines[0]).toMatch(/^Name,SKU,Category,Status,Price \(NGN\)/);
    const prices = lines.slice(1).map((l) => Number(l.split(",")[4]));
    expect([...prices].sort((a, b) => b - a)).toEqual(prices);

    // A vendor cannot export admin data; anonymous users cannot export at all
    expect((await page.request.get("/api/export/admin-users")).status()).toBe(403);
    const anonymous = await browser.newContext();
    expect((await anonymous.request.get("/api/export/vendor-products")).status()).toBe(401);
    await anonymous.close();
  });
});

test.describe("Theme", () => {
  test("is light by default, remembers a manual choice and can follow the OS", async ({ browser }) => {
    // Even when the device prefers dark, a first visit is light.
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    await page.getByRole("button", { name: "Change theme" }).first().click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // "System" follows the device (dark here).
    await page.getByRole("button", { name: "Change theme" }).first().click();
    await page.getByRole("menuitemradio", { name: "Light" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.getByRole("button", { name: "Change theme" }).first().click();
    await page.getByRole("menuitemradio", { name: "System" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await context.close();
  });
});
