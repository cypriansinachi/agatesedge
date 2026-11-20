import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the dev server with the seeded database and
 * PAYMENTS_SIMULATED=true. They mutate data, so run `pnpm db:seed` first and
 * keep workers at 1.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "e2e", testIgnore: /(screenshots|fresh-install)\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
    // Launch-day journey on an empty, bootstrapped database: run via scripts/e2e-fresh-install.sh
    { name: "fresh", testMatch: /fresh-install\.spec\.ts/, timeout: 180_000, use: { ...devices["Desktop Chrome"] } },
    { name: "docs", testMatch: /screenshots\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  // Start the dev server only when testing the default local URL.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "pnpm dev",
        url: "http://localhost:3000",
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
