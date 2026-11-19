import { expect, test } from "@playwright/test";
import { signIn, signOut } from "./helpers";

test.describe("Admin console", () => {
  test("admin approves a pending vendor application, who can then open the vendor center", async ({ page }) => {
    await signIn(page, "admin@demo.test");
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto("/admin/vendors?status=PENDING");
    await page.getByRole("link", { name: "Sound & Vision Store" }).first().click();
    await page.getByRole("button", { name: "Approve" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Approve vendor" }).click();
    await expect(page.getByText("Vendor approved")).toBeVisible();

    await signOut(page);
    await signIn(page, "vendor5@demo.test");
    await page.goto("/vendor");
    await expect(page.getByText("Here's how Sound & Vision Store is doing.")).toBeVisible();
  });

  test("admin approves a product waiting for review and it appears in the store", async ({ page }) => {
    await signIn(page, "admin@demo.test");
    await page.goto("/admin/products?status=PENDING_REVIEW");
    const row = page.getByRole("row", { name: /Galaxy Z Flip6/ });
    await row.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Product approved and live")).toBeVisible();

    await page.goto("/products?q=Z%20Flip6");
    await expect(page.getByRole("link", { name: /Galaxy Z Flip6/ }).first()).toBeVisible();
  });

  test("admin pays a requested vendor payout", async ({ page }) => {
    await signIn(page, "admin@demo.test");
    await page.goto("/admin/payouts?status=REQUESTED");
    await page.getByRole("button", { name: "Pay via Flutterwave" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Send transfer" }).click();
    await expect(page.getByText(/Payout marked as paid|Transfer initiated/)).toBeVisible();
  });

  test("admin dashboard shows platform KPIs", async ({ page }) => {
    await signIn(page, "admin@demo.test");
    await page.goto("/admin");
    await expect(page.getByText(/GMV/i).first()).toBeVisible();
    await expect(page.getByText(/commission/i).first()).toBeVisible();
  });
});
