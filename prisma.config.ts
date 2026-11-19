import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma CLI configuration (migrate, seed, studio).
 * Migrations need a direct (non-pooled) connection: Neon's Vercel integration
 * provides it as DATABASE_URL_UNPOOLED, while the app itself uses the pooled
 * DATABASE_URL at runtime (see src/lib/db.ts).
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
  },
});
