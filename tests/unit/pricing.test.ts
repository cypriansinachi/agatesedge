import { describe, expect, it } from "vitest";
import { type PricingLine, type PricingSettings, quoteCheckout, shippingFor } from "@/server/domain/pricing";

const settings: PricingSettings = {
  defaultCommissionBps: 1000, // 10%
  shippingFeeKobo: 250_000, // NGN 2,500 per vendor shipment
  freeShippingMinKobo: null,
};

function line(vendorId: string, productId: string, unitPriceKobo: number, quantity: number): PricingLine {
  return { productId, vendorId, name: productId, image: null, unitPriceKobo, quantity };
}

describe("quoteCheckout", () => {
  it("splits a multi-vendor cart into one group per vendor", () => {
    const quote = quoteCheckout(
      [
        line("vendor-a", "laptop", 1_500_000, 2),
        line("vendor-b", "earbuds", 333_333, 1),
        line("vendor-a", "mouse", 250_000, 1),
      ],
      settings,
    );

    expect(quote.groups).toHaveLength(2);
    const a = quote.groups.find((g) => g.vendorId === "vendor-a")!;
    const b = quote.groups.find((g) => g.vendorId === "vendor-b")!;

    expect(a.items.map((i) => i.productId)).toEqual(["laptop", "mouse"]);
    expect(a.items[0].lineTotalKobo).toBe(3_000_000);
    expect(a.subtotalKobo).toBe(3_250_000);
    expect(a.shippingKobo).toBe(250_000);
    expect(a.commissionKobo).toBe(325_000);
    expect(a.vendorNetKobo).toBe(3_250_000 + 250_000 - 325_000);

    expect(b.subtotalKobo).toBe(333_333);
    expect(b.commissionKobo).toBe(33_333); // 33333.3 -> 33333

    // Shipping is charged per vendor shipment.
    expect(quote.subtotalKobo).toBe(3_583_333);
    expect(quote.shippingKobo).toBe(500_000);
    expect(quote.totalKobo).toBe(4_083_333);
  });

  it("charges commission on the product subtotal only (shipping passes through to the vendor)", () => {
    const quote = quoteCheckout([line("v", "p", 100_000, 1)], settings);
    const g = quote.groups[0];
    expect(g.commissionKobo).toBe(10_000);
    expect(g.vendorNetKobo).toBe(100_000 + 250_000 - 10_000);
  });

  it("applies a per-vendor commission override and falls back to the default", () => {
    const quote = quoteCheckout(
      [line("vendor-a", "a1", 1_000_000, 1), line("vendor-b", "b1", 1_000_000, 1), line("vendor-c", "c1", 1_000_000, 1)],
      settings,
      { "vendor-b": 500, "vendor-c": null },
    );
    const byVendor = Object.fromEntries(quote.groups.map((g) => [g.vendorId, g]));
    expect(byVendor["vendor-a"].commissionBps).toBe(1000);
    expect(byVendor["vendor-a"].commissionKobo).toBe(100_000);
    expect(byVendor["vendor-b"].commissionBps).toBe(500);
    expect(byVendor["vendor-b"].commissionKobo).toBe(50_000);
    expect(byVendor["vendor-c"].commissionBps).toBe(1000);
  });

  it("supports a 0% commission override", () => {
    const quote = quoteCheckout([line("v", "p", 500_000, 1)], settings, { v: 0 });
    expect(quote.groups[0].commissionKobo).toBe(0);
    expect(quote.groups[0].vendorNetKobo).toBe(750_000);
  });

  it("gives free shipping per vendor once that vendor's subtotal reaches the threshold", () => {
    const withThreshold = { ...settings, freeShippingMinKobo: 5_000_000 };
    const quote = quoteCheckout(
      [line("big", "tv", 5_000_000, 1), line("small", "cable", 200_000, 1)],
      withThreshold,
    );
    const byVendor = Object.fromEntries(quote.groups.map((g) => [g.vendorId, g]));
    expect(byVendor.big.shippingKobo).toBe(0);
    expect(byVendor.small.shippingKobo).toBe(250_000);
    expect(quote.shippingKobo).toBe(250_000);
    expect(quote.totalKobo).toBe(5_200_000 + 250_000);
  });

  it("rejects invalid quantities", () => {
    for (const quantity of [0, -1, 1.5, Number.NaN]) {
      expect(() => quoteCheckout([line("v", "p", 1000, quantity)], settings)).toThrow("Invalid quantity");
    }
  });

  it("rejects invalid prices", () => {
    expect(() => quoteCheckout([line("v", "p", -1, 1)], settings)).toThrow("Invalid price");
    expect(() => quoteCheckout([line("v", "p", 99.5, 1)], settings)).toThrow("Invalid price");
  });

  it("returns an empty quote for an empty cart", () => {
    expect(quoteCheckout([], settings)).toEqual({ groups: [], subtotalKobo: 0, shippingKobo: 0, totalKobo: 0 });
  });

  it("keeps totals consistent: total = sum(subtotals) + sum(shipping)", () => {
    const quote = quoteCheckout(
      [line("a", "1", 12_345, 3), line("b", "2", 99_999, 2), line("c", "3", 1, 7), line("a", "4", 50_000, 1)],
      { ...settings, freeShippingMinKobo: 100_000 },
      { b: 1250 },
    );
    const sumSub = quote.groups.reduce((s, g) => s + g.subtotalKobo, 0);
    const sumShip = quote.groups.reduce((s, g) => s + g.shippingKobo, 0);
    expect(quote.totalKobo).toBe(sumSub + sumShip);
    for (const g of quote.groups) {
      expect(g.vendorNetKobo + g.commissionKobo).toBe(g.subtotalKobo + g.shippingKobo);
    }
  });
});

describe("shippingFor", () => {
  it("charges the flat fee when there is no free-shipping threshold", () => {
    expect(shippingFor(10_000_000, settings)).toBe(250_000);
  });

  it("is free at or above the threshold and charged below it", () => {
    const s = { ...settings, freeShippingMinKobo: 5_000_000 };
    expect(shippingFor(4_999_999, s)).toBe(250_000);
    expect(shippingFor(5_000_000, s)).toBe(0);
    expect(shippingFor(5_000_001, s)).toBe(0);
  });

  it("treats a threshold of 0 as always free", () => {
    expect(shippingFor(0, { ...settings, freeShippingMinKobo: 0 })).toBe(0);
  });
});
