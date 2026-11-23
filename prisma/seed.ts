/**
 * Seeds the database with a realistic electronics marketplace:
 * vendors (approved and pending), customers, products with photos,
 * ~30 historical orders with ledger entries, reviews and payouts.
 *
 * Two modes:
 *
 *  pnpm db:seed   (or `pnpm db:reset`)
 *    Development. EMPTIES EVERY TABLE, then loads everything including the
 *    admin@demo.test administrator. Refuses to run against a non-local database.
 *
 *  tsx prisma/seed.ts --showcase   (run by every Vercel build, see `vercel-build`)
 *    Live site. Controlled by the SEED_DEMO_DATA environment variable:
 *      "true"    adds the demo stores, products, orders and reviews, but only to a
 *                store that has no products and no orders yet. Never deletes
 *                anything and never creates a demo administrator: the real admin
 *                from ADMIN_EMAIL stays the only one.
 *      "remove"  deletes every @demo.test account and everything that belongs to it.
 *      unset     does nothing.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { addDays, addHours, addMinutes, format, setHours, startOfDay, subDays } from "date-fns";
import { db } from "../src/lib/db";
import { formatDate, slugify } from "../src/lib/format";
import { formatNaira, nairaToKobo } from "../src/lib/money";
import { releaseDate } from "../src/server/domain/ledger";
import { deriveOrderStatus } from "../src/server/domain/order-state";
import { quoteCheckout } from "../src/server/domain/pricing";
import { productSvg } from "./product-art";
import { BRANDS, CATEGORIES, CUSTOMERS, PRODUCTS, REVIEW_SNIPPETS, SERVICE_JOBS, SERVICES, VENDORS } from "./seed-data";

const PASSWORD = "Password123!";
const DEMO_EMAIL_DOMAIN = "@demo.test";
const SHOWCASE = process.argv.includes("--showcase");
const SETTINGS = {
  commissionBps: 1000,
  holdDays: 3,
  shippingFeeKobo: nairaToKobo(2_500),
  freeShippingMinKobo: nairaToKobo(500_000),
  minPayoutKobo: nairaToKobo(5_000),
};

// Deterministic pseudo-random generator so every seed produces the same data.
let seedState = 20261113;
function rand() {
  seedState |= 0;
  seedState = (seedState + 0x6d2b79f5) | 0;
  let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

async function resetDatabase() {
  const tables = await db.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) {
    await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  }
}

async function createUser(name: string, email: string, role: "admin" | "vendor" | "customer", createdAt: Date) {
  const id = randomUUID();
  const password = await hashPassword(PASSWORD);
  await db.user.create({
    data: {
      id,
      name,
      email,
      role,
      emailVerified: true,
      createdAt,
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password, createdAt } },
    },
  });
  return id;
}

/**
 * Real photos (public/seed/photos/<slug>-<n>.webp, credited on /credits) when the
 * product has them; otherwise generated placeholder art.
 */
async function writeProductImages(slug: string, name: string, topSlug: string) {
  const photoDir = path.join(process.cwd(), "public", "seed", "photos");
  const photos = [1, 2, 3]
    .map((n) => `${slug}-${n}.webp`)
    .filter((file) => existsSync(path.join(photoDir, file)))
    .map((file) => `/seed/photos/${file}`);
  if (photos.length > 0) return photos;

  const dir = path.join(process.cwd(), "public", "seed", "products");
  await mkdir(dir, { recursive: true });
  const file = `${slug}.svg`;
  await writeFile(path.join(dir, file), productSvg(name, topSlug));
  return [`/seed/products/${file}`];
}

/**
 * The demo seed ERASES every table. Refuse to run against anything that isn't a
 * local development database unless explicitly allowed (e.g. a throwaway preview DB).
 */
function assertSafeToSeed() {
  const url = process.env.DATABASE_URL ?? "";
  const local = /@(localhost|127\.0\.0\.1|\[::1\]|postgres|db)(:\d+)?\//.test(url);
  const production = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  if ((!local || production) && process.env.ALLOW_DEMO_SEED !== "true") {
    console.error(
      "Refusing to load demo data: this would erase a production or non-local database.\n" +
        "Use `pnpm db:bootstrap` for production. To seed a throwaway database anyway, set ALLOW_DEMO_SEED=true.",
    );
    process.exit(1);
  }
}

/**
 * Deletes every @demo.test account and everything that belongs to it: the demo
 * stores with their products, payouts and ledger, and every order placed by a demo
 * customer or containing a demo product (those are test orders). Real accounts,
 * categories, brands and settings are kept.
 */
async function removeDemoData() {
  const users = await db.user.findMany({ where: { email: { endsWith: DEMO_EMAIL_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const vendorIds = (await db.vendorProfile.findMany({ where: { userId: { in: userIds } }, select: { id: true } })).map((v) => v.id);
  const serviceIds = (await db.service.findMany({ where: { vendorId: { in: vendorIds } }, select: { id: true } })).map((s) => s.id);
  const orders = await db.order.findMany({
    where: { OR: [{ userId: { in: userIds } }, { vendorOrders: { some: { vendorId: { in: vendorIds } } } }] },
    select: { id: true, vendorOrders: { select: { id: true } } },
  });
  const orderIds = orders.map((o) => o.id);
  const vendorOrderIds = orders.flatMap((o) => o.vendorOrders.map((vo) => vo.id));

  const [ledger, payouts, deletedOrders, audit, deletedUsers] = await db.$transaction([
    db.ledgerEntry.deleteMany({ where: { OR: [{ vendorId: { in: vendorIds } }, { vendorOrderId: { in: vendorOrderIds } }] } }),
    db.payout.deleteMany({ where: { vendorId: { in: vendorIds } } }),
    db.order.deleteMany({ where: { id: { in: orderIds } } }),
    db.auditLog.deleteMany({ where: { entityId: { in: [...vendorIds, ...serviceIds] } } }),
    // cascades to stores, products, services and service requests, reviews, addresses, carts and notifications
    db.user.deleteMany({ where: { id: { in: userIds } } }),
  ]);
  console.log(
    `[demo] removed ${deletedUsers.count} demo accounts, ${vendorIds.length} stores, ${deletedOrders.count} orders, ` +
      `${payouts.count} payouts, ${ledger.count} ledger entries, ${audit.count} audit entries`,
  );
}

async function main() {
  if (!SHOWCASE) {
    assertSafeToSeed();
    console.log("Resetting database…");
    await resetDatabase();
    return loadDemoData(false);
  }

  const mode = process.env.SEED_DEMO_DATA?.trim().toLowerCase();
  if (mode === "remove") return removeDemoData();
  if (mode !== "true") {
    console.log("[demo] SEED_DEMO_DATA is not set, no demo data loaded");
    return;
  }
  const [productCount, orderCount] = await Promise.all([db.product.count(), db.order.count()]);
  if (productCount > 0 || orderCount > 0) {
    console.log(`[demo] skipped: the store already has ${productCount} products and ${orderCount} orders (demo data is only added to an empty store)`);
    return;
  }
  // Demo accounts without products or orders are left over from an interrupted load.
  if (await db.user.count({ where: { email: { endsWith: DEMO_EMAIL_DOMAIN } } })) await removeDemoData();
  try {
    await loadDemoData(true);
  } catch (error) {
    // Leave no half-loaded demo behind, so the next deployment can try again.
    console.error("[demo] loading failed, removing the partial demo data");
    await removeDemoData();
    throw error;
  }
}

async function loadDemoData(showcase: boolean) {
  const settings = showcase
    ? await db.platformSetting.upsert({ where: { id: "default" }, create: { id: "default", ...SETTINGS }, update: {} })
    : await db.platformSetting.create({ data: { id: "default", ...SETTINGS, autoApproveProducts: false } });
  const pricing = {
    defaultCommissionBps: settings.commissionBps,
    shippingFeeKobo: settings.shippingFeeKobo,
    freeShippingMinKobo: settings.freeShippingMinKobo,
  };

  // ---------------------------------------------------------------- users
  console.log("Creating users…");
  const now = new Date();
  // The live site keeps its real administrator (from ADMIN_EMAIL) and never gets a demo one.
  const adminId = showcase
    ? ((await db.user.findFirst({ where: { role: "admin" }, orderBy: { createdAt: "asc" }, select: { id: true } }))?.id ?? null)
    : await createUser("Platform Admin", "admin@demo.test", "admin", subDays(now, 120));

  const customerIds: string[] = [];
  for (const [i, c] of CUSTOMERS.entries()) {
    const id = await createUser(c.name, c.email, "customer", subDays(now, 90 - i * 7));
    customerIds.push(id);
    await db.address.create({
      data: { userId: id, fullName: c.name, phone: c.phone, line1: c.line1, city: c.city, state: c.state, isDefault: true },
    });
  }

  // -------------------------------------------------------------- catalog
  console.log("Creating categories and brands…");
  const categoryBySlug = new Map<string, { id: string; topSlug: string }>();
  // On a live site the bootstrap has already created these; reuse them.
  const findOrCreateCategory = async (data: Parameters<typeof db.category.create>[0]["data"] & { slug: string }) =>
    (await db.category.findUnique({ where: { slug: data.slug }, select: { id: true } })) ??
    (await db.category.create({ data, select: { id: true } }));
  for (const [i, cat] of CATEGORIES.entries()) {
    const parent = await findOrCreateCategory({
      name: cat.name,
      slug: cat.slug,
      icon: cat.icon,
      description: cat.description,
      sortOrder: i,
      specTemplate: cat.specTemplate as object[],
    });
    categoryBySlug.set(cat.slug, { id: parent.id, topSlug: cat.slug });
    for (const [j, child] of cat.children.entries()) {
      const c = await findOrCreateCategory({
        name: child.name,
        slug: child.slug,
        parentId: parent.id,
        sortOrder: j,
        specTemplate: cat.specTemplate as object[],
      });
      categoryBySlug.set(child.slug, { id: c.id, topSlug: cat.slug });
    }
  }

  const brandIdByName = new Map<string, string>();
  for (const name of BRANDS) {
    const slug = slugify(name);
    const b = (await db.brand.findUnique({ where: { slug }, select: { id: true } })) ?? (await db.brand.create({ data: { name, slug } }));
    brandIdByName.set(name, b.id);
  }

  // -------------------------------------------------------------- vendors
  console.log("Creating vendors…");
  const vendorIdByKey = new Map<string, { id: string; userId: string; commissionBps: number | null }>();
  for (const [i, v] of VENDORS.entries()) {
    const createdAt = subDays(now, 100 - i * 10);
    const userId = await createUser(v.ownerName, v.email, v.status === "APPROVED" ? "vendor" : "customer", createdAt);
    const profile = await db.vendorProfile.create({
      data: {
        userId,
        storeName: v.storeName,
        slug: slugify(v.storeName),
        description: v.description,
        phone: v.phone,
        businessEmail: v.email,
        address: v.address,
        city: v.city,
        state: v.state,
        bankCode: v.bankCode,
        bankName: v.bankName,
        accountNumber: v.accountNumber,
        accountName: v.ownerName.toUpperCase(),
        status: v.status,
        commissionBps: v.commissionBps ?? null,
        yearsExperience: v.yearsExperience ?? null,
        qualifications: v.qualifications ?? null,
        approvedAt: v.status === "APPROVED" ? addDays(createdAt, 1) : null,
        createdAt,
      },
    });
    vendorIdByKey.set(v.key, { id: profile.id, userId, commissionBps: profile.commissionBps });
  }

  // ------------------------------------------------------------- products
  console.log("Creating products and images…");
  const products: Array<{ id: string; vendorId: string; name: string; priceKobo: number; image: string; stock: number }> = [];
  for (const [i, p] of PRODUCTS.entries()) {
    const vendor = vendorIdByKey.get(p.vendor)!;
    const category = categoryBySlug.get(p.category);
    if (!category) throw new Error(`Unknown category ${p.category}`);
    const slug = slugify(p.name);
    const images = await writeProductImages(slug, p.name, category.topSlug);
    const created = await db.product.create({
      data: {
        vendorId: vendor.id,
        categoryId: category.id,
        brandId: p.brand ? brandIdByName.get(p.brand) : undefined,
        name: p.name,
        slug,
        shortDescription: p.short,
        description: `${p.short}\n\n${p.name} is sold by a verified Agatesedge vendor. ${
          p.condition === "REFURBISHED"
            ? "This unit has been professionally refurbished, tested and graded."
            : p.condition === "USED"
              ? "This is a pre-owned unit that has been inspected and fully tested."
              : "Brand new and sealed in original packaging."
        } ${p.warranty ? `Comes with a ${p.warranty}-month seller warranty.` : ""}\n\nWhat's in the box: ${p.name}, user manual${
          category.topSlug === "electronic-components" ? "." : ", charging accessories where applicable."
        }`,
        priceKobo: nairaToKobo(p.price),
        compareAtKobo: p.compareAt ? nairaToKobo(p.compareAt) : null,
        stockQty: p.stock === 0 ? 0 : p.stock + 20, // historical orders below consume some stock
        lowStockThreshold: p.price > 300_000 ? 2 : 5,
        sku: `${p.vendor.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(4, "0")}`,
        condition: p.condition ?? "NEW",
        warrantyMonths: p.warranty ?? 0,
        specs: p.specs,
        status: p.status ?? "ACTIVE",
        isFeatured: p.featured ?? false,
        createdAt: subDays(now, between(20, 80)),
        images: { create: images.map((url, idx) => ({ url, alt: p.name, sortOrder: idx })) },
      },
    });
    if (created.status === "ACTIVE" && created.stockQty > 0) {
      products.push({
        id: created.id,
        vendorId: vendor.id,
        name: created.name,
        priceKobo: created.priceKobo,
        image: images[0],
        stock: created.stockQty,
      });
    }
  }

  // ------------------------------------------------------- order history
  console.log("Creating historical orders…");
  const commissionOverrides = Object.fromEntries([...vendorIdByKey.values()].map((v) => [v.id, v.commissionBps]));
  const deliveredItems: Array<{ orderItemId: string; productId: string; userId: string; at: Date }> = [];

  for (let i = 0; i < 32; i++) {
    const userIndex = i % customerIds.length;
    const userId = customerIds[userIndex];
    const customer = CUSTOMERS[userIndex];
    // The first few orders are placed today with one item from each main vendor, so
    // every demo store always has a paid order waiting to be shipped.
    const fulfilKeys = ["gadgethub", "technova", "circuit", "powerplus", "sparkline", "netcore"];
    const forcedVendor = i < fulfilKeys.length ? vendorIdByKey.get(fulfilKeys[i])?.id : undefined;
    const forced = forcedVendor ? products.find((p) => p.vendorId === forcedVendor) : undefined;
    const daysAgo = forced ? 0 : between(1, 29);
    const placedAt = addMinutes(subDays(now, daysAgo), -between(30, 600));

    // 1–3 different products, sometimes from different vendors
    const lineCount = forced ? 1 : between(1, 3);
    const chosen = new Map<string, (typeof products)[number]>();
    if (forced) chosen.set(forced.id, forced);
    while (chosen.size < lineCount) {
      const p = pick(products);
      chosen.set(p.id, p);
    }
    const lines = [...chosen.values()].map((p) => ({
      productId: p.id,
      vendorId: p.vendorId,
      name: p.name,
      image: p.image,
      unitPriceKobo: p.priceKobo,
      quantity: p.priceKobo > nairaToKobo(200_000) ? 1 : between(1, 3),
    }));
    const quote = quoteCheckout(lines, pricing, commissionOverrides);

    const paidAt = addMinutes(placedAt, 4);
    const orderNumber = `AE-${format(placedAt, "yyMMdd")}-${String(1000 + i).padStart(6, "S")}`;

    const order = await db.order.create({
      data: {
        orderNumber,
        userId,
        status: "PAID",
        subtotalKobo: quote.subtotalKobo,
        shippingKobo: quote.shippingKobo,
        totalKobo: quote.totalKobo,
        shippingAddress: { fullName: customer.name, phone: customer.phone, line1: customer.line1, city: customer.city, state: customer.state, country: "Nigeria" },
        contactEmail: customer.email,
        contactPhone: customer.phone,
        paidAt,
        createdAt: placedAt,
        payments: {
          create: {
            provider: "simulated",
            txRef: `${orderNumber}-SEED`,
            providerTxId: `sim_ok_${orderNumber}-SEED`,
            amountKobo: quote.totalKobo,
            status: "SUCCESSFUL",
            verifiedAt: paidAt,
            createdAt: placedAt,
          },
        },
      },
    });

    const statuses: Array<"PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED"> = [];
    for (const g of quote.groups) {
      // Older orders are further along the fulfilment pipeline.
      let status: "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" =
        daysAgo >= 7 ? "DELIVERED" : daysAgo >= 3 ? pick(["SHIPPED", "DELIVERED"]) : daysAgo >= 1 ? pick(["PROCESSING", "SHIPPED"]) : "PROCESSING";
      if (i === 9 || i === 21) status = "CANCELLED";
      statuses.push(status);

      const shippedAt = addHours(paidAt, between(6, 30));
      const deliveredAt = addDays(shippedAt, between(1, 3));

      const vo = await db.vendorOrder.create({
        data: {
          orderId: order.id,
          vendorId: g.vendorId,
          status,
          subtotalKobo: g.subtotalKobo,
          shippingKobo: g.shippingKobo,
          commissionBps: g.commissionBps,
          commissionKobo: g.commissionKobo,
          vendorNetKobo: g.vendorNetKobo,
          carrier: status === "SHIPPED" || status === "DELIVERED" ? pick(["GIG Logistics", "DHL", "Kwik Delivery", "Sendbox"]) : null,
          trackingNumber: status === "SHIPPED" || status === "DELIVERED" ? `TRK${between(100000, 999999)}` : null,
          shippedAt: status === "SHIPPED" || status === "DELIVERED" ? shippedAt : null,
          deliveredAt: status === "DELIVERED" ? deliveredAt : null,
          cancelledAt: status === "CANCELLED" ? addHours(paidAt, 5) : null,
          cancelReason: status === "CANCELLED" ? "Item damaged in warehouse" : null,
          refundRequired: status === "CANCELLED",
          createdAt: placedAt,
          items: {
            create: g.items.map((it) => ({
              productId: it.productId,
              productName: it.name,
              productImage: it.image,
              unitPriceKobo: it.unitPriceKobo,
              quantity: it.quantity,
              lineTotalKobo: it.lineTotalKobo,
            })),
          },
        },
        include: { items: true },
      });

      // Timeline
      const events: Array<{ status: "AWAITING_PAYMENT" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED"; note: string; createdAt: Date }> = [
        { status: "AWAITING_PAYMENT", note: "Order placed", createdAt: placedAt },
        { status: "PROCESSING", note: "Payment confirmed", createdAt: paidAt },
      ];
      if (status === "SHIPPED" || status === "DELIVERED") events.push({ status: "SHIPPED", note: `Shipped via ${vo.carrier} (tracking ${vo.trackingNumber})`, createdAt: shippedAt });
      if (status === "DELIVERED") events.push({ status: "DELIVERED", note: "Marked as delivered", createdAt: deliveredAt });
      if (status === "CANCELLED") events.push({ status: "CANCELLED", note: "Cancelled by vendor: Item damaged in warehouse", createdAt: addHours(paidAt, 5) });
      await db.orderEvent.createMany({ data: events.map((e) => ({ ...e, vendorOrderId: vo.id })) });

      // Stock movement
      if (status !== "CANCELLED") {
        for (const it of vo.items) {
          await db.product.update({
            where: { id: it.productId! },
            data: { stockQty: { decrement: it.quantity }, soldCount: { increment: it.quantity } },
          });
        }
      }

      // Ledger
      const availableAt = status === "DELIVERED" ? releaseDate(deliveredAt, settings.holdDays) : null;
      await db.ledgerEntry.createMany({
        data: [
          { vendorId: g.vendorId, vendorOrderId: vo.id, type: "SALE_CREDIT", amountKobo: g.subtotalKobo + g.shippingKobo, description: `Sale — order ${orderNumber}`, availableAt, createdAt: paidAt },
          { vendorId: g.vendorId, vendorOrderId: vo.id, type: "COMMISSION", amountKobo: -g.commissionKobo, description: `Platform commission (${g.commissionBps / 100}%) — order ${orderNumber}`, availableAt, createdAt: paidAt },
          ...(status === "CANCELLED"
            ? [{ vendorId: g.vendorId, vendorOrderId: vo.id, type: "REVERSAL" as const, amountKobo: -(g.subtotalKobo + g.shippingKobo - g.commissionKobo), description: `Reversal — order ${orderNumber} cancelled`, availableAt: null, createdAt: addHours(paidAt, 5) }]
            : []),
        ],
      });

      if (status === "DELIVERED") {
        for (const it of vo.items) deliveredItems.push({ orderItemId: it.id, productId: it.productId!, userId, at: deliveredAt });
      }
    }

    await db.order.update({ where: { id: order.id }, data: { status: deriveOrderStatus("PAID", statuses) } });
  }

  // -------------------------------------------------------------- reviews
  console.log("Creating reviews…");
  for (const item of deliveredItems) {
    if (rand() > 0.65) continue;
    const rating = pick([5, 5, 5, 4, 4, 3]);
    const snippet = pick(REVIEW_SNIPPETS[rating]);
    await db.review.create({
      data: {
        productId: item.productId,
        userId: item.userId,
        orderItemId: item.orderItemId,
        rating,
        title: snippet.title,
        comment: snippet.comment,
        createdAt: addHours(item.at, between(2, 48)),
      },
    });
  }
  const ratings = await db.review.groupBy({ by: ["productId"], _avg: { rating: true }, _count: { _all: true } });
  for (const r of ratings) {
    await db.product.update({
      where: { id: r.productId },
      data: { ratingAvg: Math.round((r._avg.rating ?? 0) * 10) / 10, ratingCount: r._count._all },
    });
  }

  // -------------------------------------------------------------- payouts
  console.log("Creating payouts…");
  const payoutPlan: Array<{ key: string; fraction: number; status: "PAID" | "REQUESTED" }> = [
    { key: "gadgethub", fraction: 0.5, status: "PAID" },
    { key: "technova", fraction: 0.4, status: "REQUESTED" },
    { key: "circuit", fraction: 0.6, status: "PAID" },
  ];
  for (const plan of payoutPlan) {
    const vendor = vendorIdByKey.get(plan.key)!;
    const profile = await db.vendorProfile.findUniqueOrThrow({ where: { id: vendor.id } });
    const agg = await db.ledgerEntry.aggregate({ where: { vendorId: vendor.id, availableAt: { lte: now } }, _sum: { amountKobo: true } });
    const available = agg._sum.amountKobo ?? 0;
    const amount = Math.floor((available * plan.fraction) / 100_000) * 100_000; // round down to ₦1,000
    if (amount < settings.minPayoutKobo) continue;
    const requestedAt = subDays(now, plan.status === "PAID" ? 4 : 1);
    const payout = await db.payout.create({
      data: {
        vendorId: vendor.id,
        amountKobo: amount,
        status: plan.status,
        reference: `PO-${format(requestedAt, "yyMMdd")}-SEED${plan.key.slice(0, 3).toUpperCase()}`,
        bankCode: profile.bankCode,
        bankName: profile.bankName,
        accountNumber: profile.accountNumber,
        accountName: profile.accountName,
        method: plan.status === "PAID" ? "manual" : null,
        processedById: plan.status === "PAID" ? adminId : null,
        processedAt: plan.status === "PAID" ? addHours(requestedAt, 6) : null,
        requestedAt,
      },
    });
    await db.ledgerEntry.create({
      data: {
        vendorId: vendor.id,
        payoutId: payout.id,
        type: "PAYOUT_DEBIT",
        amountKobo: -amount,
        description: `Payout request ${payout.reference}`,
        availableAt: requestedAt,
        createdAt: requestedAt,
      },
    });
  }

  // -------------------------------------------------------------- services
  console.log("Creating services and service requests…");
  const serviceByKey = new Map<string, { id: string; vendorId: string; vendorUserId: string; title: string; storeName: string }>();
  for (const [i, sv] of SERVICES.entries()) {
    const vendor = vendorIdByKey.get(sv.vendor)!;
    const created = await db.service.create({
      data: {
        vendorId: vendor.id,
        category: sv.category,
        title: sv.title,
        slug: slugify(sv.title),
        summary: sv.summary,
        description: sv.description,
        priceType: sv.priceType,
        priceKobo: sv.price != null ? nairaToKobo(sv.price) : null,
        priceUnit: sv.priceUnit ?? null,
        duration: sv.duration ?? null,
        areas: sv.areas,
        createdAt: subDays(now, 80 - i),
      },
    });
    const storeName = VENDORS.find((v) => v.key === sv.vendor)!.storeName;
    serviceByKey.set(sv.key, { id: created.id, vendorId: vendor.id, vendorUserId: vendor.userId, title: created.title, storeName });
  }

  const customerByEmail = new Map(CUSTOMERS.map((c, i) => [c.email, { ...c, id: customerIds[i] }]));
  const latest = addMinutes(now, -10);
  const clamp = (d: Date) => (d > latest ? latest : d);
  for (const [i, job] of SERVICE_JOBS.entries()) {
    const service = serviceByKey.get(job.service)!;
    const customer = customerByEmail.get(job.customer)!;
    // Demo jobs come in during working hours; today's arrive shortly before the seed runs.
    const workday = addMinutes(setHours(startOfDay(subDays(now, job.daysAgo)), between(8, 14)), between(0, 59));
    const createdAt = workday < latest ? workday : addMinutes(now, -between(40, 180));
    const before = job.messages ?? [];
    const after = job.afterQuote ?? [];
    const quotedAt = job.quote != null ? clamp(addMinutes(createdAt, (before.length + 1) * 45 + between(30, 240))) : null;
    const booked = job.status === "ACCEPTED" || job.status === "COMPLETED";
    const acceptedAt = booked && quotedAt ? clamp(addMinutes(quotedAt, (after.length + 1) * 50 + between(30, 300))) : null;
    const completedAt = job.status === "COMPLETED" && acceptedAt ? clamp(addDays(acceptedAt, between(1, 3))) : null;
    const closed = job.status === "DECLINED" || job.status === "CANCELLED";
    const closedAt = closed ? clamp(addHours(quotedAt ?? createdAt, between(4, 24))) : null;
    const visitDate = quotedAt ? addDays(quotedAt, between(2, 5)) : null;

    const request = await db.serviceRequest.create({
      data: {
        reference: `SR-${format(createdAt, "yyMMdd")}-D${String(i + 1).padStart(3, "0")}`,
        serviceId: service.id,
        vendorId: service.vendorId,
        customerId: customer.id,
        status: job.status,
        details: job.details,
        address: customer.line1,
        city: customer.city,
        state: customer.state,
        contactPhone: customer.phone,
        preferredDate: job.status === "REQUESTED" ? addDays(now, 4) : null,
        quoteKobo: job.quote != null ? nairaToKobo(job.quote) : null,
        quoteNote: job.quoteNote ?? null,
        visitDate,
        quotedAt,
        acceptedAt,
        completedAt,
        closedAt,
        closedBy: job.status === "DECLINED" ? "provider" : job.status === "CANCELLED" ? "customer" : null,
        closeReason: job.closeReason ?? null,
        createdAt,
        updatedAt: closedAt ?? completedAt ?? acceptedAt ?? quotedAt ?? createdAt,
      },
    });

    const author = (who: "customer" | "provider") => (who === "customer" ? customer.id : service.vendorUserId);
    const messages = [
      ...before.map(([who, body], k) => ({ authorId: author(who), body, createdAt: clamp(addMinutes(createdAt, (k + 1) * 45)) })),
      ...(quotedAt && job.quote != null
        ? [
            {
              authorId: service.vendorUserId,
              body: `Quote: ${formatNaira(nairaToKobo(job.quote))}${visitDate ? ` · proposed date ${formatDate(visitDate)}` : ""}\n${job.quoteNote ?? ""}`.trim(),
              createdAt: quotedAt,
            },
          ]
        : []),
      ...after.map(([who, body], k) => ({ authorId: author(who), body, createdAt: clamp(addMinutes(quotedAt ?? createdAt, (k + 1) * 50)) })),
    ];
    if (messages.length) await db.serviceMessage.createMany({ data: messages.map((m) => ({ ...m, requestId: request.id })) });

    if (job.rating && completedAt) {
      await db.serviceReview.create({
        data: {
          requestId: request.id,
          serviceId: service.id,
          userId: customer.id,
          rating: job.rating,
          comment: job.review ?? "",
          createdAt: clamp(addHours(completedAt, between(2, 30))),
        },
      });
    }
    if (job.status === "REQUESTED") {
      await db.notification.create({
        data: {
          userId: service.vendorUserId,
          type: "service.requested",
          title: "New service request",
          body: `${customer.name} requested "${service.title}" in ${customer.city}, ${customer.state}.`,
          link: `/vendor/service-requests/${request.id}`,
          createdAt,
        },
      });
    } else if (job.status === "QUOTED") {
      await db.notification.create({
        data: {
          userId: customer.id,
          type: "service.quoted",
          title: "You have a quote",
          body: `${service.storeName} quoted ${formatNaira(nairaToKobo(job.quote ?? 0))} for "${service.title}".`,
          link: `/account/services/${request.id}`,
          createdAt: quotedAt ?? createdAt,
        },
      });
    }
  }
  for (const sv of serviceByKey.values()) {
    const [jobs, rating] = await Promise.all([
      db.serviceRequest.count({ where: { serviceId: sv.id, status: "COMPLETED" } }),
      db.serviceReview.aggregate({ where: { serviceId: sv.id }, _avg: { rating: true }, _count: { _all: true } }),
    ]);
    await db.service.update({
      where: { id: sv.id },
      data: { jobsCompleted: jobs, ratingAvg: Math.round((rating._avg.rating ?? 0) * 10) / 10, ratingCount: rating._count._all },
    });
  }

  // -------------------------------------------------------- notifications
  const vendor1 = vendorIdByKey.get("gadgethub")!;
  await db.notification.createMany({
    data: [
      // The live admin's own notifications are left alone (they would outlive `SEED_DEMO_DATA=remove`).
      ...(adminId && !showcase
        ? [
            { userId: adminId, type: "vendor.applied", title: "New vendor application", body: "Sound & Vision Store applied to sell on Agatesedge.", link: "/admin/vendors?status=PENDING" },
            { userId: adminId, type: "product.review", title: "Product awaiting review", body: 'Gadget Hub Lagos submitted "Samsung Galaxy Z Flip6 256GB".', link: "/admin/products?status=PENDING_REVIEW" },
          ]
        : []),
      { userId: vendor1.userId, type: "vendor.approved", title: "Welcome to Agatesedge 🎉", body: "Your store is approved. Start listing products!", link: "/vendor", readAt: subDays(now, 60) },
      { userId: customerIds[0], type: "welcome", title: "Welcome to Agatesedge", body: "Shop genuine electronics from verified Nigerian vendors.", link: "/" },
    ],
  });

  await db.auditLog.createMany({
    data: [...vendorIdByKey.entries()]
      .filter(([key]) => VENDORS.find((v) => v.key === key)?.status === "APPROVED")
      .map(([, v]) => ({ actorId: adminId, action: "vendor.approve", entityType: "VendorProfile", entityId: v.id, createdAt: subDays(now, 70) })),
  });

  const counts = {
    users: await db.user.count(),
    vendors: await db.vendorProfile.count(),
    products: await db.product.count(),
    orders: await db.order.count(),
    reviews: await db.review.count(),
    payouts: await db.payout.count(),
    services: await db.service.count(),
    serviceRequests: await db.serviceRequest.count(),
  };
  console.log(showcase ? "[demo] demo data loaded:" : "Seed complete:", counts);
  console.log(`\nDemo accounts (password: ${PASSWORD})`);
  if (!showcase) console.log("  admin@demo.test     – administrator");
  console.log("  vendor1@demo.test   – Gadget Hub Lagos (vendor2–4 also available)");
  console.log("  vendor5@demo.test   – pending vendor application");
  console.log("  customer@demo.test  – customer");
  console.log("  vendor8@demo.test   – Brightline Electrical Services (engineer; vendor9–11 offer services too)");
  if (showcase) console.log("  (administrator: your own ADMIN_EMAIL account; remove the demo with SEED_DEMO_DATA=remove)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
