import path from "node:path";
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe("Vendor center", () => {
  test("vendor ships and delivers a paid order", async ({ page }) => {
    await signIn(page, "vendor1@demo.test");
    await expect(page).toHaveURL(/\/vendor$/);
    await expect(page.getByText("Gross sales")).toBeVisible();

    await page.goto("/vendor/orders?status=PROCESSING");
    await page.getByRole("link", { name: "Fulfil" }).first().click();
    await expect(page).toHaveURL(/\/vendor\/orders\/.+/);

    await page.getByRole("button", { name: "Mark as shipped" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Courier").selectOption("DHL");
    await dialog.getByLabel("Tracking number").fill("DHL-E2E-12345");
    await dialog.getByRole("button", { name: "Confirm shipment" }).click();
    await expect(page.getByText("DHL-E2E-12345").filter({ visible: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "Mark as delivered" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Mark delivered" }).click();
    await expect(page.getByText("Marked as delivered").filter({ visible: true }).first()).toBeVisible();
  });

  test("vendor lists a new product for review", async ({ page }) => {
    await signIn(page, "vendor1@demo.test");
    await page.goto("/vendor/products/new");

    const name = `E2E Test Earbuds ${Date.now()}`;
    await page.getByLabel("Product name").fill(name);
    await page.getByLabel("Category").selectOption({ label: "Earbuds" });
    await page.getByLabel("Brand").selectOption({ label: "Oraimo" });
    await page.getByLabel("Full description").fill("Wireless earbuds created by the automated end-to-end test suite.");
    await page.getByLabel("Selling price (₦)").fill("25000");
    await page.locator("#stockQty").fill("15");
    await page.getByLabel(/Noise cancelling/).selectOption("Yes");
    await page.locator('input[type="file"][name="images"]').setInputFiles(path.join(__dirname, "fixtures", "product.png"));
    await page.getByRole("button", { name: "Submit for review" }).click();

    await expect(page).toHaveURL(/\/vendor\/products\/.+\?created=1/, { timeout: 30_000 });
    await expect(page.getByText("submitted for review")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  });

  test("vendor updates stock from the inventory page", async ({ page }) => {
    await signIn(page, "vendor3@demo.test");
    await page.goto("/vendor/inventory?low=1");
    const row = page.getByRole("row", { name: /Starter Kit/ });
    await row.getByLabel("Stock quantity").fill("12");
    await row.getByRole("button", { name: "Save stock" }).click();
    await expect(page.getByText("Stock updated")).toBeVisible();
  });
});
