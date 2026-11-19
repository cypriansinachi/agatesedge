/**
 * Vendor onboarding: application (with bank account resolution), admin
 * approval / rejection / suspension and their effect on the storefront.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addToCart } from "@/server/services/cart.service";
import { applyAsVendor, approveVendor, rejectVendor, suspendVendor } from "@/server/services/vendor.service";
import { vendorApplicationSchema } from "@/lib/validators/vendor";
import { createAdmin, createCustomer, createProduct, createVendor, resetDb } from "./helpers";

beforeEach(async () => {
  await resetDb();
});

/** Parsed exactly like the "Sell on Agatesedge" form submission. */
const application = (overrides: Record<string, string> = {}) =>
  vendorApplicationSchema.parse({
    storeName: "Lagos Gadget Hub",
    description: "Phones, laptops and accessories.",
    phone: "0803 123 4567",
    businessEmail: "sales@lagosgadgethub.ng",
    address: "12 Allen Avenue",
    city: "Ikeja",
    state: "Lagos",
    bankCode: "058",
    accountNumber: "0123456789",
    ...overrides,
  });

describe("vendor application", () => {
  it("applyAsVendor resolves the bank account and creates a PENDING profile", async () => {
    const admin = await createAdmin();
    const user = await createCustomer();

    const profile = await applyAsVendor({ id: user.id, role: "customer" }, application());

    expect(profile).toMatchObject({
      userId: user.id,
      status: "PENDING",
      storeName: "Lagos Gadget Hub",
      slug: "lagos-gadget-hub",
      phone: "08031234567",
      bankCode: "058",
      bankName: "Guaranty Trust Bank",
      accountNumber: "0123456789",
      accountName: "TEST ACCOUNT 6789",
    });
    // Still a customer until an admin approves.
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe("customer");
    expect(await db.notification.count({ where: { userId: admin.id, type: "vendor.applied" } })).toBe(1);
  });

  it("rejects duplicate applications, admin applicants and unknown banks", async () => {
    const user = await createCustomer();
    await applyAsVendor({ id: user.id, role: "customer" }, application());
    await expect(applyAsVendor({ id: user.id, role: "customer" }, application())).rejects.toThrow(
      "You have already applied to sell on Agatesedge",
    );

    const admin = await createAdmin();
    await expect(applyAsVendor({ id: admin.id, role: "admin" }, application())).rejects.toThrow(
      "Administrators cannot open a store",
    );

    const other = await createCustomer();
    await expect(
      applyAsVendor({ id: other.id, role: "customer" }, application({ bankCode: "999" })),
    ).rejects.toThrow("Select a valid bank");
    expect(await db.vendorProfile.count()).toBe(1);
  });

  it("gives a second store with the same name a unique slug", async () => {
    const first = await createCustomer();
    const second = await createCustomer();
    const a = await applyAsVendor({ id: first.id, role: "customer" }, application());
    const b = await applyAsVendor({ id: second.id, role: "customer" }, application());
    expect(a.slug).toBe("lagos-gadget-hub");
    expect(b.slug).toMatch(/^lagos-gadget-hub-[a-z0-9]{4}$/);
  });
});

describe("admin review of applications", () => {
  async function pendingApplication() {
    const admin = await createAdmin();
    const user = await createCustomer();
    const profile = await applyAsVendor({ id: user.id, role: "customer" }, application());
    return { admin, user, profile };
  }

  it("approveVendor sets APPROVED and upgrades the user's role to vendor", async () => {
    const { admin, user, profile } = await pendingApplication();

    await approveVendor(admin.id, profile.id);

    const after = await db.vendorProfile.findUniqueOrThrow({ where: { id: profile.id } });
    expect(after.status).toBe("APPROVED");
    expect(after.approvedAt).toBeInstanceOf(Date);
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe("vendor");
    expect(await db.auditLog.count({ where: { action: "vendor.approve", entityId: profile.id, actorId: admin.id } })).toBe(1);
    expect(await db.notification.count({ where: { userId: user.id, type: "vendor.approved" } })).toBe(1);
  });

  it("rejectVendor only applies to PENDING applications and records the reason", async () => {
    const { admin, user, profile } = await pendingApplication();

    await rejectVendor(admin.id, profile.id, "CAC registration could not be verified");
    const rejected = await db.vendorProfile.findUniqueOrThrow({ where: { id: profile.id } });
    expect(rejected).toMatchObject({ status: "REJECTED", statusReason: "CAC registration could not be verified" });
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe("customer");

    // Already rejected -> cannot be rejected again.
    await expect(rejectVendor(admin.id, profile.id, "Again")).rejects.toThrow("Cannot change a rejected vendor to rejected");

    // An approved vendor cannot be "rejected" (they must be suspended instead).
    const approved = await createVendor();
    await expect(rejectVendor(admin.id, approved.vendor.id, "Too late")).rejects.toThrow(
      "Cannot change a approved vendor to rejected",
    );
  });

  it("a rejected applicant can re-apply, which resets the profile to PENDING", async () => {
    const { admin, user, profile } = await pendingApplication();
    await rejectVendor(admin.id, profile.id, "Blurry documents");

    const again = await applyAsVendor({ id: user.id, role: "customer" }, application({ storeName: "Lagos Gadget Hub Ltd" }));
    expect(again.id).toBe(profile.id);
    expect(again).toMatchObject({ status: "PENDING", statusReason: null, storeName: "Lagos Gadget Hub Ltd" });
  });

  it("suspending a vendor hides their products from shoppers; re-approval restores them", async () => {
    const admin = await createAdmin();
    const { vendor } = await createVendor();
    const product = await createProduct({ vendorId: vendor.id });
    const customer = await createCustomer();

    await suspendVendor(admin.id, vendor.id, "Multiple customer complaints");
    expect((await db.vendorProfile.findUniqueOrThrow({ where: { id: vendor.id } })).status).toBe("SUSPENDED");
    await expect(addToCart(customer.id, product.id, 1)).rejects.toThrow("Product not found");

    await approveVendor(admin.id, vendor.id);
    await expect(addToCart(customer.id, product.id, 1)).resolves.toEqual({ quantity: 1 });
  });

  it("returns NotFound for an unknown vendor", async () => {
    const admin = await createAdmin();
    await expect(approveVendor(admin.id, "missing")).rejects.toThrow("Vendor not found");
  });
});
