import { describe, expect, it } from "vitest";
import {
  applyBps,
  bpsToPercent,
  discountPercent,
  formatNaira,
  formatNairaCompact,
  koboToNaira,
  nairaToKobo,
  percentToBps,
} from "@/lib/money";

describe("formatNaira", () => {
  it("formats whole naira amounts without decimals", () => {
    expect(formatNaira(150_000)).toBe("₦1,500");
    expect(formatNaira(0)).toBe("₦0");
    expect(formatNaira(100_000_000)).toBe("₦1,000,000");
  });

  it("shows two decimals when the amount has kobo", () => {
    expect(formatNaira(150_050)).toBe("₦1,500.50");
    expect(formatNaira(123_456_789)).toBe("₦1,234,567.89");
  });

  it("formats negative amounts (e.g. ledger debits)", () => {
    expect(formatNaira(-250_000)).toBe("-₦2,500");
  });

  it("formats compact amounts for dashboards", () => {
    expect(formatNairaCompact(125_000_000)).toBe("₦1.3M");
  });
});

describe("applyBps", () => {
  it("applies a basis-point rate to an integer amount", () => {
    expect(applyBps(1_000_000, 1000)).toBe(100_000); // 10%
    expect(applyBps(1_000_000, 0)).toBe(0);
    expect(applyBps(1_000_000, 10_000)).toBe(1_000_000); // 100%
  });

  it("rounds to the nearest kobo, halves away from zero", () => {
    expect(applyBps(10_001, 1000)).toBe(1000); // 1000.1 -> 1000
    expect(applyBps(15, 1000)).toBe(2); // 1.5 -> 2
    expect(applyBps(5, 1000)).toBe(1); // 0.5 -> 1
    expect(applyBps(-5, 1000)).toBe(-1); // -0.5 -> -1 (not -0)
    expect(applyBps(333_333, 500)).toBe(16_667); // 16666.65 -> 16667
  });

  it("always returns an integer", () => {
    for (const amount of [1, 7, 99, 12_345, 999_999]) {
      for (const bps of [1, 250, 333, 1000, 1250]) {
        expect(Number.isInteger(applyBps(amount, bps))).toBe(true);
      }
    }
  });

  it("rejects non-integer amounts and out-of-range rates", () => {
    expect(() => applyBps(10.5, 1000)).toThrow("amountKobo must be an integer");
    expect(() => applyBps(1000, -1)).toThrow("bps must be an integer between 0 and 10000");
    expect(() => applyBps(1000, 10_001)).toThrow();
    expect(() => applyBps(1000, 12.5)).toThrow();
  });
});

describe("naira <-> kobo conversion", () => {
  it("converts naira to integer kobo", () => {
    expect(nairaToKobo(1500)).toBe(150_000);
    expect(nairaToKobo(0)).toBe(0);
  });

  it("avoids floating-point drift", () => {
    // 19.99 * 100 === 1998.9999999999998 in IEEE-754
    expect(nairaToKobo(19.99)).toBe(1999);
    expect(nairaToKobo(0.1 + 0.2)).toBe(30);
  });

  it("rejects non-finite values", () => {
    expect(() => nairaToKobo(Number.NaN)).toThrow("Invalid amount");
    expect(() => nairaToKobo(Number.POSITIVE_INFINITY)).toThrow("Invalid amount");
  });

  it("converts kobo back to naira", () => {
    expect(koboToNaira(150_050)).toBe(1500.5);
  });

  it("converts between percent and basis points", () => {
    expect(percentToBps(12.5)).toBe(1250);
    expect(bpsToPercent(750)).toBe(7.5);
  });
});

describe("discountPercent", () => {
  it("computes the rounded discount from the compare-at price", () => {
    expect(discountPercent(75_000, 100_000)).toBe(25);
    expect(discountPercent(66_667, 100_000)).toBe(33);
  });

  it("returns 0 when there is no valid compare-at price", () => {
    expect(discountPercent(100_000, null)).toBe(0);
    expect(discountPercent(100_000, undefined)).toBe(0);
    expect(discountPercent(100_000, 100_000)).toBe(0);
    expect(discountPercent(100_000, 90_000)).toBe(0);
  });
});
