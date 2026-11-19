import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe("Role-based access control", () => {
  test("anonymous users are redirected to sign in for protected areas", async ({ page }) => {
    for (const path of ["/admin", "/vendor", "/account/orders", "/cart"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/sign-in\?next=/);
    }
  });

  test("customers cannot open the vendor center or admin console", async ({ page }) => {
    await signIn(page, "customer@demo.test");
    await page.goto("/vendor");
    await expect(page.getByRole("heading", { name: "Access denied" }).filter({ visible: true })).toBeVisible();
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Access denied" }).filter({ visible: true })).toBeVisible();
  });

  test("vendors cannot open the admin console", async ({ page }) => {
    await signIn(page, "vendor2@demo.test");
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Access denied" }).filter({ visible: true })).toBeVisible();
  });

  test("a pending applicant sees their application status", async ({ page }) => {
    await signIn(page, "vendor5@demo.test");
    await page.goto("/sell");
    await expect(page.getByText("Application under review").filter({ visible: true })).toBeVisible();
  });
});
