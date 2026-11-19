/**
 * Integration-test helpers: database reset, data factories and small
 * workflow shortcuts (checkout, pay, fund a vendor wallet).
 */
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { randomSuffix, slugify } from "@/lib/format";
import type { ProductStatus, VendorStatus } from "@/generated/prisma/enums";
import type { PlatformSetting } from "@/generated/prisma/client";
import { addToCart } from "@/server/services/cart.service";
import { placeOrder } from "@/server/services/order.service";
import { confirmPayment } from "@/server/services/payment.service";

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

/** Throws unless DATABASE_URL points at a database whose name contains "test". */
export function assertTestDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  let name = "";
  try {
    name = new URL(url).pathname.replace(/^\//, "");
  } catch {
    // fall through
  }
  if (!/test/i.test(name)) {
    throw new Error(`Refusing to run integration tests against database "${name || url}"`);
  }
}

let truncateSql: string | null = null;

/** Empties every public table except Prisma's migration history. */
export async function resetDb() {
  assertTestDatabase();
  if (truncateSql === null) {
    const tables = await db.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    truncateSql = tables.length
      ? `TRUNCATE TABLE ${tables.map((t) => `"public"."${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`
      : "";
  }
  if (truncateSql) await db.$executeRawUnsafe(truncateSql);
}

type SettingsInput = Partial<Omit<PlatformSetting, "id" | "updatedAt">>;

/** Upserts the singleton PlatformSetting row. */
export async function setSettings(values: SettingsInput = {}) {
  return db.platformSetting.upsert({
    where: { id: "default" },
    create: { id: "default", ...values },
    update: values,
  });
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

let counter = 0;
export const uniq = () => `${(++counter).toString(36)}${randomSuffix(5)}`;

type Role = "customer" | "vendor" | "admin";

export async function createUser(role: Role, overrides: { name?: string; email?: string } = {}) {
  const tag = uniq();
  return db.user.create({
    data: {
      id: randomUUID(),
      name: overrides.name ?? `Test ${role} ${tag}`,
      email: overrides.email ?? `${role}-${tag}@test.agatesedge.ng`,
      role,
      emailVerified: true,
    },
  });
}

export const createCustomer = (overrides?: { name?: string; email?: string }) => createUser("customer", overrides);
export const createAdmin = (overrides?: { name?: string; email?: string }) => createUser("admin", overrides);

export async function createVendor(
  overrides: { storeName?: string; status?: VendorStatus; commissionBps?: number | null; name?: string } = {},
) {
  const user = await createUser("vendor", { name: overrides.name });
  const storeName = overrides.storeName ?? `Test Store ${uniq()}`;
  const status = overrides.status ?? "APPROVED";
  const vendor = await db.vendorProfile.create({
    data: {
      userId: user.id,
      storeName,
      slug: `${slugify(storeName)}-${uniq()}`,
      phone: "08031234567",
      businessEmail: `store-${uniq()}@test.agatesedge.ng`,
      address: "12 Allen Avenue",
      city: "Ikeja",
      state: "Lagos",
      bankCode: "058",
      bankName: "Guaranty Trust Bank",
      accountNumber: "0123456789",
      accountName: "TEST ACCOUNT 6789",
      status,
      approvedAt: status === "APPROVED" ? new Date() : null,
      commissionBps: overrides.commissionBps ?? null,
    },
  });
  return {
    user,
    vendor,
    actor: { kind: "vendor" as const, userId: user.id, vendorId: vendor.id },
  };
}

export async function createCategory(overrides: { name?: string; specTemplate?: object } = {}) {
  const name = overrides.name ?? `Category ${uniq()}`;
  return db.category.create({
    data: { name, slug: `${slugify(name)}-${uniq()}`, specTemplate: overrides.specTemplate },
  });
}

export async function createProduct(input: {
  vendorId: string;
  categoryId?: string;
  name?: string;
  priceKobo?: number;
  stockQty?: number;
  status?: ProductStatus;
}) {
  const categoryId = input.categoryId ?? (await createCategory()).id;
  const name = input.name ?? `Test Product ${uniq()}`;
  return db.product.create({
    data: {
      vendorId: input.vendorId,
      categoryId,
      name,
      slug: `${slugify(name)}-${uniq()}`,
      description: "A product created by the automated test suite.",
      priceKobo: input.priceKobo ?? 100_000,
      stockQty: input.stockQty ?? 10,
      status: input.status ?? "ACTIVE",
    },
  });
}

export async function createAddress(userId: string) {
  return db.address.create({
    data: {
      userId,
      fullName: "Ada Okafor",
      phone: "08031234567",
      line1: "5 Admiralty Way",
      city: "Lekki",
      state: "Lagos",
      isDefault: true,
    },
  });
}

// ---------------------------------------------------------------------------
// Workflow shortcuts
// ---------------------------------------------------------------------------

export type User = Awaited<ReturnType<typeof createUser>>;

export const buyerOf = (user: User) => ({ id: user.id, email: user.email, name: user.name });
export const customerActor = (user: User) => ({ kind: "customer" as const, userId: user.id });
export const adminActor = (user: User) => ({ kind: "admin" as const, userId: user.id });

/** Adds products to the customer's cart and places the order (simulated gateway). */
export async function checkout(customer: User, items: Array<{ productId: string; quantity: number }>) {
  for (const item of items) await addToCart(customer.id, item.productId, item.quantity);
  const address = await createAddress(customer.id);
  const placed = await placeOrder(buyerOf(customer), { addressId: address.id });
  const payment = await latestPayment(placed.orderId);
  return { ...placed, txRef: payment.txRef, paymentId: payment.id };
}

export async function latestPayment(orderId: string) {
  return db.payment.findFirstOrThrow({ where: { orderId }, orderBy: { createdAt: "desc" } });
}

/** Simulates a successful card payment for the order's latest payment attempt. */
export async function payOrder(orderId: string) {
  const payment = await latestPayment(orderId);
  return confirmPayment({ txRef: payment.txRef, transactionId: `sim_ok_${payment.txRef}` });
}

/** Credits a vendor wallet with funds that are already withdrawable. */
export async function fundVendor(vendorId: string, amountKobo: number) {
  return db.ledgerEntry.create({
    data: {
      vendorId,
      type: "ADJUSTMENT",
      amountKobo,
      description: "Test funding",
      availableAt: new Date(Date.now() - 60_000),
    },
  });
}

export async function getOrder(orderId: string) {
  return db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { vendorOrders: { include: { items: true }, orderBy: { createdAt: "asc" } }, payments: true },
  });
}
