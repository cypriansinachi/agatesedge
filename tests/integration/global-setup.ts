/**
 * Runs once before the integration project: applies all Prisma migrations to
 * the dedicated test database (never the development database).
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { requireTestDatabaseUrl } from "../test-env";

export default function setup() {
  const root = path.resolve(__dirname, "../..");
  const databaseUrl = requireTestDatabaseUrl(root);
  const prismaCli = createRequire(path.join(root, "package.json")).resolve("prisma/build/index.js");

  try {
    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      cwd: root,
      // prisma.config.ts reads env("DATABASE_URL"); dotenv does not override an existing value.
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
      encoding: "utf8",
    });
  } catch (error) {
    const e = error as { stdout?: string; stderr?: string; message: string };
    throw new Error(`prisma migrate deploy failed for the test database:\n${e.stdout ?? ""}\n${e.stderr ?? e.message}`);
  }
}
