import { describe, expect, it } from "vitest";
import { fieldErrorsFromZod } from "@/lib/errors";
import { addressSchema, signUpSchema } from "@/lib/validators/account";
import { settingsSchema } from "@/lib/validators/admin";
import { nigerianPhone } from "@/lib/validators/common";
import { reviewSchema, shipSchema } from "@/lib/validators/order";
import { productSchema } from "@/lib/validators/product";
import { payoutRequestSchema, vendorApplicationSchema } from "@/lib/validators/vendor";

function errorsOf(result: { success: boolean; error?: unknown }) {
  expect(result.success).toBe(false);
  return fieldErrorsFromZod(result.error as Parameters<typeof fieldErrorsFromZod>[0]);
}

describe("signUpSchema", () => {
  const valid = { name: "Ada Okafor", email: "Ada@Example.COM", password: "Password123!", confirmPassword: "Password123!" };

  it("accepts a valid sign-up and lower-cases the email", () => {
    const parsed = signUpSchema.parse(valid);
    expect(parsed.email).toBe("ada@example.com");
  });

  it("rejects mismatched passwords on the confirmPassword field", () => {
    const errors = errorsOf(signUpSchema.safeParse({ ...valid, confirmPassword: "Password123?" }));
    expect(errors.confirmPassword).toEqual(["Passwords do not match"]);
  });

  it("rejects passwords shorter than 8 characters", () => {
    const errors = errorsOf(signUpSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }));
    expect(errors.password).toEqual(["Password must be at least 8 characters"]);
  });

  it("rejects an invalid email address", () => {
    const errors = errorsOf(signUpSchema.safeParse({ ...valid, email: "not-an-email" }));
    expect(errors.email).toBeDefined();
  });
});

describe("productSchema", () => {
  const valid = {
    name: "Samsung Galaxy S24",
    categoryId: "cat_1",
    description: "Flagship Android phone with a 6.2-inch display.",
    price: "850000",
    compareAtPrice: "",
    stockQty: "12",
    lowStockThreshold: "3",
    condition: "NEW",
    warrantyMonths: "12",
  };

  it("converts naira form values to integer kobo", () => {
    const parsed = productSchema.parse(valid);
    expect(parsed.price).toBe(85_000_000);
    expect(parsed.compareAtPrice).toBeUndefined();
    expect(parsed.stockQty).toBe(12);
    expect(parsed.intent).toBe("submit");
  });

  it("accepts a compare-at price higher than the selling price", () => {
    expect(productSchema.parse({ ...valid, compareAtPrice: "900000" }).compareAtPrice).toBe(90_000_000);
  });

  it("rejects a compare-at price lower than (or equal to) the selling price", () => {
    for (const compareAtPrice of ["800000", "850000"]) {
      const errors = errorsOf(productSchema.safeParse({ ...valid, compareAtPrice }));
      expect(errors.compareAtPrice).toEqual(["Compare-at price must be higher than the selling price"]);
    }
  });

  it("rejects a zero price, negative stock and fractional stock", () => {
    expect(errorsOf(productSchema.safeParse({ ...valid, price: "0" })).price).toBeDefined();
    expect(errorsOf(productSchema.safeParse({ ...valid, stockQty: "-1" })).stockQty).toBeDefined();
    expect(errorsOf(productSchema.safeParse({ ...valid, stockQty: "1.5" })).stockQty).toEqual([
      "Stock quantity must be a whole number",
    ]);
  });

  it("rejects an unknown product condition", () => {
    expect(errorsOf(productSchema.safeParse({ ...valid, condition: "BROKEN" })).condition).toBeDefined();
  });
});

describe("nigerianPhone", () => {
  it.each([
    ["0803 123 4567", "08031234567"],
    ["0803-123-4567", "08031234567"],
    ["+234 803 123 4567", "+2348031234567"],
    ["2349012345678", "2349012345678"],
    ["07011112222", "07011112222"],
  ])("normalises %s to %s", (input, expected) => {
    expect(nigerianPhone.parse(input)).toBe(expected);
  });

  it.each(["12345", "0803123456", "080312345678", "06031234567", "08231234567", "+1 415 555 0100", "0803abc4567"])(
    "rejects %s",
    (input) => {
      const result = nigerianPhone.safeParse(input);
      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toBe("Enter a valid Nigerian phone number");
    },
  );
});

describe("other form schemas", () => {
  it("addressSchema requires a valid Nigerian state and turns the checkbox into a boolean", () => {
    const base = { fullName: "Ada Okafor", phone: "08031234567", line1: "5 Admiralty Way", city: "Lekki" };
    expect(addressSchema.parse({ ...base, state: "Lagos", isDefault: "on" })).toMatchObject({ state: "Lagos", isDefault: true });
    expect(addressSchema.parse({ ...base, state: "FCT" }).isDefault).toBe(false);
    expect(errorsOf(addressSchema.safeParse({ ...base, state: "Texas" })).state).toEqual(["Select a state"]);
  });

  it("vendorApplicationSchema requires a 10-digit NUBAN account number", () => {
    const base = {
      storeName: "Lagos Gadget Hub",
      phone: "08031234567",
      businessEmail: "Sales@GadgetHub.ng",
      address: "12 Allen Avenue",
      city: "Ikeja",
      state: "Lagos",
      bankCode: "058",
    };
    expect(vendorApplicationSchema.parse({ ...base, accountNumber: "0123456789" }).businessEmail).toBe("sales@gadgethub.ng");
    expect(errorsOf(vendorApplicationSchema.safeParse({ ...base, accountNumber: "12345" })).accountNumber).toEqual([
      "Account number must be 10 digits (NUBAN)",
    ]);
  });

  it("payoutRequestSchema converts the requested naira amount to kobo", () => {
    expect(payoutRequestSchema.parse({ amount: "5000" }).amount).toBe(500_000);
    expect(payoutRequestSchema.safeParse({ amount: "abc" }).success).toBe(false);
  });

  it("settingsSchema caps the commission at 50%", () => {
    const base = { holdDays: "3", shippingFee: "2500", minPayout: "5000" };
    expect(settingsSchema.safeParse({ ...base, commissionPercent: "10" }).success).toBe(true);
    expect(errorsOf(settingsSchema.safeParse({ ...base, commissionPercent: "51" })).commissionPercent).toEqual([
      "Commission cannot exceed 50%",
    ]);
  });

  it("reviewSchema requires a 1-5 rating and a meaningful comment", () => {
    expect(reviewSchema.safeParse({ orderItemId: "x", rating: "5", comment: "Great laptop, fast delivery" }).success).toBe(true);
    expect(errorsOf(reviewSchema.safeParse({ orderItemId: "x", rating: "0", comment: "Great laptop!" })).rating).toEqual([
      "Select a rating",
    ]);
    expect(errorsOf(reviewSchema.safeParse({ orderItemId: "x", rating: "4", comment: "ok" })).comment).toBeDefined();
  });

  it("shipSchema requires a carrier and tracking number", () => {
    expect(errorsOf(shipSchema.safeParse({ vendorOrderId: "vo", carrier: "", trackingNumber: "" }))).toMatchObject({
      carrier: ["Carrier must be at least 2 characters"],
      trackingNumber: ["Tracking number must be at least 3 characters"],
    });
  });
});
