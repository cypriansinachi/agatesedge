/**
 * Resolves the connection string of the dedicated *test* database.
 *
 * The URL comes from `TEST_DATABASE_URL` (process env first, then `.env`).
 * `.env` is parsed, not loaded, so the development `DATABASE_URL` never leaks
 * into the test process. The URL is rejected unless the database name contains
 * "test" and differs from the development database, because the integration
 * suite TRUNCATEs every table before each test.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "dotenv";

function readDotEnv(root: string): Record<string, string> {
  const file = path.join(root, ".env");
  return existsSync(file) ? parse(readFileSync(file)) : {};
}

function databaseName(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
  } catch {
    return "";
  }
}

export function isSafeTestDatabaseUrl(url: string | undefined, devUrl?: string): url is string {
  if (!url) return false;
  const name = databaseName(url);
  if (!/test/i.test(name)) return false;
  if (devUrl && databaseName(devUrl) === name && new URL(devUrl).host === new URL(url).host) return false;
  return true;
}

/** Returns the test database URL, or undefined when none is configured. */
export function findTestDatabaseUrl(root = process.cwd()): string | undefined {
  const fileEnv = readDotEnv(root);
  return process.env.TEST_DATABASE_URL || fileEnv.TEST_DATABASE_URL || undefined;
}

/** Returns the test database URL or throws a descriptive error. */
export function requireTestDatabaseUrl(root = process.cwd()): string {
  const url = findTestDatabaseUrl(root);
  const devUrl = readDotEnv(root).DATABASE_URL;
  if (!url) {
    throw new Error("TEST_DATABASE_URL is not set (add it to .env). Integration tests need a dedicated database.");
  }
  if (!isSafeTestDatabaseUrl(url, devUrl)) {
    throw new Error(
      `Refusing to use "${databaseName(url)}" for integration tests: the database name must contain "test" ` +
        "and must not be the development database.",
    );
  }
  return url;
}
