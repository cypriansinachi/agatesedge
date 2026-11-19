import path from "node:path";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";
import { findTestDatabaseUrl } from "./tests/test-env";

const root = __dirname;

// Shared, deterministic runtime configuration for every test process.
const baseEnv = {
  PAYMENTS_SIMULATED: "true",
  SMTP_HOST: "",
  APP_URL: "http://localhost:3000",
  FLW_SECRET_HASH: "test-hash",
  FLW_SECRET_KEY: "",
  STORAGE_DRIVER: "local",
};

export default defineConfig({
  plugins: [tsconfigPaths({ root })],
  resolve: {
    alias: {
      // `server-only` throws outside the Next.js server bundle; tests import server modules directly.
      "server-only": path.resolve(root, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
          env: {
            ...baseEnv,
            // Unit tests must never reach a database: point Prisma at a closed port.
            DATABASE_URL: "postgresql://unit-tests@127.0.0.1:1/unit_tests_have_no_database",
          },
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          // Every file truncates the shared test database, so files must run one at a time.
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
          globalSetup: ["tests/integration/global-setup.ts"],
          setupFiles: ["tests/integration/setup.ts"],
          env: {
            ...baseEnv,
            // Empty when not configured; global-setup then fails with a clear message.
            DATABASE_URL: findTestDatabaseUrl(root) ?? "",
          },
        },
      },
    ],
  },
});
