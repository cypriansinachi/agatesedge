/** Per-file setup for integration tests. */
import { afterAll, beforeAll, vi } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabase } from "./helpers";

beforeAll(() => {
  assertTestDatabase();
});

afterAll(async () => {
  vi.restoreAllMocks();
  await db.$disconnect();
  // db.ts caches the client on globalThis; drop it so a reused worker builds a fresh one.
  delete (globalThis as { prisma?: unknown }).prisma;
});
