import { type Browser, expect, type Page, test } from "@playwright/test";
import { signIn } from "./helpers";

/**
 * A customer hires an engineer: request → question in the thread → quote →
 * accept (phone number revealed) → completed → review. Also checks that an engineer
 * can publish a new service. Uses the seeded demo data (run `pnpm db:seed` first).
 */
test.describe.configure({ mode: "serial" });

const SERVICE = "Home solar system installation (3 to 10 kVA)";
const ENGINEER = "vendor9@demo.test"; // SunHarvest Solar Installers
const CUSTOMER = "aisha@demo.test"; // Kano, which SunHarvest covers
const run = Date.now().toString(36);
let requestPath = "";

async function as(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  return page;
}

const toast = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first();

test.describe("Services", () => {
  test("a guest can browse and filter services", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Departments" }).getByRole("link", { name: "Services" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hire an engineer");

    await page.getByRole("link", { name: /^Solar & inverters \d+$/ }).click();
    await expect(page).toHaveURL(/category=solar-inverter/);
    await expect(page.getByRole("heading", { level: 2, name: "Solar & inverter installation" })).toBeVisible();
    await page.getByLabel("State").selectOption("Kano");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/category=solar-inverter.*state=Kano|state=Kano.*category=solar-inverter/);
    await page.getByRole("link", { name: new RegExp(SERVICE.replace(/[()]/g, "\\$&")) }).first().click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(SERVICE);
    await expect(page.getByText("SunHarvest Solar Installers").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in to request" })).toBeVisible();
  });

  test("the customer sends a request", async ({ browser }) => {
    const page = await as(browser, CUSTOMER);
    await page.goto("/services?q=solar+system");
    await page.getByRole("link", { name: new RegExp(SERVICE.replace(/[()]/g, "\\$&")) }).first().click();

    await page.getByLabel("What do you need done?").fill(`5 kVA system for a bungalow in Nassarawa GRA, run ${run}. Lights, fridge, TV and a pumping machine.`);
    await page.getByLabel("Address").fill("18 Zoo Road");
    await page.getByLabel("City / area").fill("Kano");
    // The previous page stays mounted but hidden after client navigation, so pick the visible field.
    await page.getByLabel("State").filter({ visible: true }).selectOption("Kano");
    await page.getByLabel("Phone").fill("08033334455");
    await page.getByRole("button", { name: "Send request" }).click();

    await expect(page).toHaveURL(/\/account\/services\/[^/?]+\?sent=1/, { timeout: 30_000 });
    await expect(page.getByText("Request sent to SunHarvest Solar Installers")).toBeVisible();
    await expect(page.getByText("Their phone number appears here once you accept a quote.")).toBeVisible();
    requestPath = new URL(page.url()).pathname;
  });

  test("the engineer asks a question and sends a quote", async ({ browser }) => {
    const page = await as(browser, ENGINEER);
    await page.goto("/vendor/service-requests?status=REQUESTED");
    await page.getByRole("row", { name: /Aisha Bello/ }).getByRole("link", { name: "Reply" }).first().click();
    await expect(page.getByText(`run ${run}`)).toBeVisible();

    await page.getByPlaceholder("Write to Aisha Bello…").fill("Is the roof concrete or aluminium?");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Is the roof concrete or aluminium?")).toBeVisible();

    await page.getByRole("button", { name: "Send quote" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Price for the job (₦)").fill("3450000");
    await dialog.getByLabel("Message to the customer").fill("5 kVA hybrid inverter, 8 panels and a 10 kWh lithium battery, installed in 3 days.");
    await dialog.getByRole("button", { name: "Send quote" }).click();
    await expect(toast(page, "Quote sent")).toBeVisible();
    await expect(page.getByText("₦3,450,000").first()).toBeVisible();
  });

  test("the customer accepts the quote and sees the engineer's phone number", async ({ browser }) => {
    const page = await as(browser, CUSTOMER);
    await page.goto(requestPath);
    await expect(page.getByText("Is the roof concrete or aluminium?")).toBeVisible();
    await page.getByPlaceholder("Write to SunHarvest Solar Installers…").fill("Concrete, with a parapet.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Concrete, with a parapet.")).toBeVisible();

    await page.getByRole("button", { name: "Accept quote" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Accept quote" }).click();
    await expect(page.getByRole("link", { name: "08061234509" })).toBeVisible();
    await expect(page.getByText("Booked", { exact: true }).first()).toBeVisible();
  });

  test("the engineer completes the job and the customer reviews it", async ({ browser }) => {
    const engineer = await as(browser, ENGINEER);
    await engineer.goto(requestPath.replace("/account/services/", "/vendor/service-requests/"));
    await engineer.getByRole("button", { name: "Mark as completed" }).click();
    await engineer.getByRole("dialog").getByRole("button", { name: "Mark completed" }).click();
    await expect(toast(engineer, "Job marked as completed")).toBeVisible();

    const customer = await as(browser, CUSTOMER);
    await customer.goto(requestPath);
    await customer.getByRole("button", { name: "4 stars" }).click();
    await customer.getByLabel("Your review").fill(`Clean installation and clear explanation of the app (${run}).`);
    await customer.getByRole("button", { name: "Post review" }).click();
    await expect(toast(customer, "Thanks for your review")).toBeVisible();
    await expect(customer.getByText("Your review", { exact: true })).toBeVisible();
    await expect(customer.getByText(`Clean installation and clear explanation of the app (${run}).`)).toBeVisible();
  });

  test("an engineer publishes a new service", async ({ browser }) => {
    const page = await as(browser, ENGINEER);
    await page.goto("/vendor/services/new");
    const title = `Solar panel cleaning ${run}`;
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("Category").selectOption("solar-inverter");
    await page.getByLabel("Short summary").fill("Panel washing and a quick output check.");
    await page.getByLabel("Full description").fill("We wash the panels with soft brushes and clean water, then check the inverter readings before and after.");
    await page.getByLabel("How do you price it?").selectOption("FIXED");
    await page.getByLabel("Price (₦)").fill("15000");
    await page.getByRole("button", { name: "Publish service" }).click();

    await expect(page).toHaveURL(/\/vendor\/services\?created=1/, { timeout: 30_000 });
    await expect(page.getByRole("cell", { name: new RegExp(title) })).toBeVisible();
    await page.goto(`/services?q=${encodeURIComponent(title)}`);
    await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible();
  });
});
