import { describe, expect, it } from "vitest";
import {
  formatSpecValue,
  parseSpecTemplate,
  parseSpecValues,
  type SpecField,
  specsFromForm,
} from "@/server/domain/specs";

const laptopTemplate: SpecField[] = [
  { key: "ram", label: "RAM", type: "select", options: ["8GB", "16GB", "32GB"], filterable: true },
  { key: "storage", label: "Storage", type: "number", unit: "GB" },
  { key: "cpu", label: "Processor", type: "text" },
  { key: "screen", label: "Screen size", type: "number", unit: "inches" },
];

describe("specsFromForm", () => {
  it("keeps valid values for fields in the template", () => {
    const specs = specsFromForm(laptopTemplate, {
      "spec.ram": "16GB",
      "spec.storage": "512",
      "spec.cpu": "  Intel Core i7-1360P ",
      "spec.screen": "14.5",
    });
    expect(specs).toEqual({ ram: "16GB", storage: "512", cpu: "Intel Core i7-1360P", screen: "14.5" });
  });

  it("drops select values that are not one of the allowed options", () => {
    expect(specsFromForm(laptopTemplate, { "spec.ram": "64GB" })).toEqual({});
    expect(specsFromForm(laptopTemplate, { "spec.ram": "16gb" })).toEqual({}); // case-sensitive
  });

  it("drops non-numeric values for number fields", () => {
    expect(specsFromForm(laptopTemplate, { "spec.storage": "lots", "spec.screen": "14in" })).toEqual({});
  });

  it("ignores empty values, non-string values and keys outside the template", () => {
    const specs = specsFromForm(laptopTemplate, {
      "spec.ram": "   ",
      "spec.cpu": 42,
      "spec.gpu": "RTX 4060",
      ram: "8GB",
    });
    expect(specs).toEqual({});
  });

  it("truncates long text values to 200 characters", () => {
    const specs = specsFromForm(laptopTemplate, { "spec.cpu": "x".repeat(500) });
    expect(specs.cpu).toHaveLength(200);
  });
});

describe("spec template / value parsing", () => {
  it("parseSpecTemplate keeps only well-formed field definitions", () => {
    const parsed = parseSpecTemplate([
      { key: "ram", label: "RAM", type: "select", options: ["8GB"] },
      { key: "bad" },
      null,
      "junk",
      { key: "cpu", label: "CPU", type: "text" },
    ]);
    expect(parsed.map((f) => f.key)).toEqual(["ram", "cpu"]);
    expect(parseSpecTemplate({ not: "an array" })).toEqual([]);
    expect(parseSpecTemplate(null)).toEqual([]);
  });

  it("parseSpecValues stringifies values and drops empty ones", () => {
    expect(parseSpecValues({ ram: "8GB", storage: 512, cpu: "", gpu: null, wifi: "  " })).toEqual({
      ram: "8GB",
      storage: "512",
    });
    expect(parseSpecValues(["8GB"])).toEqual({});
    expect(parseSpecValues(undefined)).toEqual({});
  });

  it("formatSpecValue appends the unit when the field has one", () => {
    expect(formatSpecValue(laptopTemplate[1], "512")).toBe("512 GB");
    expect(formatSpecValue(laptopTemplate[0], "16GB")).toBe("16GB");
    expect(formatSpecValue(undefined, "x")).toBe("x");
  });
});
