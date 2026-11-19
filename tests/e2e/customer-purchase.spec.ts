import { expect, test } from "@playwright/test";
import { openProduct, signIn } from "./helpers";

test.describe("Customer purchase journey", () => {
  test("anonymous visitors are asked to sign in before adding to cart", async ({ page }) => {
    await openProduct(page, "Oraimo FreePods 4");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page).toHaveURL(/\/sign-in\?next=/);
  });

  test("multi-vendor checkout with simulated Flutterwave payment", async ({ page }) => {
    await signIn(page, "tunde@demo.test");

    // Item from vendor 1 (Gadget Hub Lagos)
    await openProduct(page, "Oraimo FreePods 4");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByText("Added to cart")).toBeVisible();

    // Item from vendor 3 (Circuit Corner Electronics)
    await openProduct(page, "ESP32 DevKit");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByText("Added to cart").first()).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByText("items from 2 sellers")).toBeVisible();
    await page.getByRole("link", { name: "Proceed to checkout" }).click();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByText(/Shipment 2 ·/).filter({ visible: true }).first()).toBeVisible();
    await page.getByRole("button", { name: /^Pay ₦/ }).click();

    // Simulated hosted checkout
    await expect(page).toHaveURL(/\/checkout\/simulate/);
    await page.getByRole("link", { name: "Pay now (successful)" }).click();

    await expect(page).toHaveURL(/\/checkout\/result/);
    await expect(page.getByRole("heading", { name: "Payment successful!" })).toBeVisible();

    await page.getByRole("link", { name: "View order" }).click();
    await expect(page).toHaveURL(/\/account\/orders\//);
    // Next.js keeps previously visited pages mounted but hidden, so only match visible text.
    await expect(page.getByText(/Shipment 1 ·/).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText(/Shipment 2 ·/).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Payment confirmed").filter({ visible: true }).first()).toBeVisible();

    // Cart was emptied of purchased items
    await page.goto("/cart");
    await expect(page.getByText("Your cart is empty")).toBeVisible();
  });

  test("failed payment can be retried", async ({ page }) => {
    await signIn(page, "aisha@demo.test");
    await openProduct(page, "HC‑SR04 Ultrasonic");
    await page.getByRole("button", { name: "Buy now" }).click();
    await expect(page).toHaveURL(/\/cart/);
    await page.getByRole("link", { name: "Proceed to checkout" }).click();
    await page.getByRole("button", { name: /^Pay ₦/ }).click();
    await page.getByRole("link", { name: "Simulate failed payment" }).click();
    await expect(page.getByRole("heading", { name: "Payment failed" })).toBeVisible();

    await page.getByRole("button", { name: "Try payment again" }).click();
    await expect(page).toHaveURL(/\/checkout\/simulate/);
    await page.getByRole("link", { name: "Pay now (successful)" }).click();
    await expect(page.getByRole("heading", { name: "Payment successful!" })).toBeVisible();
  });
});
