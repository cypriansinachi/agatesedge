import { describe, expect, it } from "vitest";
import {
  formatDate,
  generateOrderNumber,
  maskAccountNumber,
  pluralize,
  randomSuffix,
  slugify,
  titleCase,
} from "@/lib/format";

describe("format helpers", () => {
  it("slugifies product and store names", () => {
    expect(slugify("Apple iPhone 15 Pro Max (256GB)")).toBe("apple-iphone-15-pro-max-256gb");
    expect(slugify("  Café Électronique!! ")).toBe("cafe-electronique");
    expect(slugify("---")).toBe("");
    expect(slugify("a".repeat(120))).toHaveLength(80);
  });

  it("generates order numbers in the AE-yyMMdd-XXXXXX format", () => {
    const number = generateOrderNumber(new Date(2026, 10, 13));
    expect(number).toMatch(/^AE-261113-[A-Z0-9]{6}$/);
  });

  it("generates random base-36 suffixes of the requested length", () => {
    expect(randomSuffix(8)).toMatch(/^[a-z0-9]{8}$/);
    const many = new Set(Array.from({ length: 200 }, () => randomSuffix(6)));
    expect(many.size).toBeGreaterThan(195);
  });

  it("masks bank account numbers except the last four digits", () => {
    expect(maskAccountNumber("0123456789")).toBe("••••••6789");
    expect(maskAccountNumber("1234")).toBe("1234");
  });

  it("pluralizes and title-cases labels", () => {
    expect(pluralize(1, "item")).toBe("1 item");
    expect(pluralize(3, "item")).toBe("3 items");
    expect(pluralize(2, "battery", "batteries")).toBe("2 batteries");
    expect(titleCase("PENDING_PAYMENT")).toBe("Pending Payment");
  });

  it("formats dates for display", () => {
    expect(formatDate(new Date(2026, 10, 13))).toBe("13 Nov 2026");
  });
});
