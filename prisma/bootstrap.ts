/**
 * Production-safe bootstrap. Idempotent: it only CREATES what is missing and never
 * updates or deletes existing rows, so it can run on every deployment
 * (see the `vercel-build` script).
 *
 *  - platform settings (defaults)
 *  - the standard category tree with spec templates, and brands
 *  - the first administrator, from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME
 *
 * Run manually with: pnpm db:bootstrap
 * (Demo data lives in prisma/seed.ts and is never loaded by this script.)
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../src/lib/db";
import { slugify } from "../src/lib/format";
import { BRANDS, CATEGORIES } from "./seed-data";

async function ensureSettings() {
  await db.platformSetting.upsert({ where: { id: "default" }, create: { id: "default" }, update: {} });
}

async function ensureCatalog() {
  let created = 0;
  for (const [i, cat] of CATEGORIES.entries()) {
    const parent =
      (await db.category.findUnique({ where: { slug: cat.slug } })) ??
      (created++,
      await db.category.create({
        data: {
          name: cat.name,
          slug: cat.slug,
          icon: cat.icon,
          description: cat.description,
          sortOrder: i,
          specTemplate: cat.specTemplate as object[],
        },
      }));
    for (const [j, child] of cat.children.entries()) {
      const exists = await db.category.findUnique({ where: { slug: child.slug }, select: { id: true } });
      if (exists) continue;
      await db.category.create({
        data: { name: child.name, slug: child.slug, parentId: parent.id, sortOrder: j, specTemplate: cat.specTemplate as object[] },
      });
      created++;
    }
  }
  const brands = await db.brand.createMany({
    data: BRANDS.map((name) => ({ name, slug: slugify(name) })),
    skipDuplicates: true,
  });
  return { categoriesCreated: created, brandsCreated: brands.count };
}

async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    const admins = await db.user.count({ where: { role: "admin" } });
    return admins ? "admin exists" : "skipped (set ADMIN_EMAIL and ADMIN_PASSWORD to create the first admin)";
  }
  if (password.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters");

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "admin") {
      await db.user.update({ where: { id: existing.id }, data: { role: "admin" } });
      return `promoted ${email} to admin`;
    }
    return `admin ${email} already exists (password unchanged)`;
  }

  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      name: process.env.ADMIN_NAME?.trim() || "Agatesedge Admin",
      email,
      role: "admin",
      emailVerified: true,
      accounts: {
        create: { id: randomUUID(), accountId: id, providerId: "credential", password: await hashPassword(password) },
      },
    },
  });
  return `created admin ${email}`;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.warn("[bootstrap] DATABASE_URL is not set — skipping.");
    return;
  }
  await ensureSettings();
  const catalog = await ensureCatalog();
  const admin = await ensureAdmin();
  console.log(`[bootstrap] settings ok · categories +${catalog.categoriesCreated} · brands +${catalog.brandsCreated} · ${admin}`);
}

main()
  .catch((error) => {
    console.error("[bootstrap] failed:", error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
