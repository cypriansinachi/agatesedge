import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { servicePriceLabel } from "@/lib/service-categories";
import { quoteSchema, serviceSchema } from "@/lib/validators/service";
import { canPerform, isOpen, nextServiceStatus } from "@/server/domain/service-request";

describe("service request life cycle", () => {
  it("lets the provider quote a new request and revise a quote", () => {
    expect(nextServiceStatus("quote", "provider", "REQUESTED")).toBe("QUOTED");
    expect(nextServiceStatus("quote", "provider", "QUOTED")).toBe("QUOTED");
  });

  it("only lets the customer accept, and only once a quote exists", () => {
    expect(nextServiceStatus("accept", "customer", "QUOTED")).toBe("ACCEPTED");
    expect(canPerform("accept", "customer", "REQUESTED")).toBe(false);
    expect(canPerform("accept", "provider", "QUOTED")).toBe(false);
  });

  it("only lets the provider complete a booked job", () => {
    expect(nextServiceStatus("complete", "provider", "ACCEPTED")).toBe("COMPLETED");
    expect(canPerform("complete", "provider", "QUOTED")).toBe(false);
    expect(canPerform("complete", "customer", "ACCEPTED")).toBe(false);
  });

  it("has the provider decline before booking and cancel after", () => {
    expect(nextServiceStatus("decline", "provider", "REQUESTED")).toBe("DECLINED");
    expect(nextServiceStatus("decline", "provider", "QUOTED")).toBe("DECLINED");
    expect(canPerform("decline", "provider", "ACCEPTED")).toBe(false);
    expect(canPerform("cancel", "provider", "REQUESTED")).toBe(false);
    expect(nextServiceStatus("cancel", "provider", "ACCEPTED")).toBe("CANCELLED");
  });

  it("lets the customer cancel until the job is completed", () => {
    for (const status of ["REQUESTED", "QUOTED", "ACCEPTED"] as const) {
      expect(nextServiceStatus("cancel", "customer", status)).toBe("CANCELLED");
    }
    expect(canPerform("cancel", "customer", "COMPLETED")).toBe(false);
  });

  it("treats completed, declined and cancelled requests as final", () => {
    for (const status of ["COMPLETED", "DECLINED", "CANCELLED"] as const) {
      expect(isOpen(status)).toBe(false);
      for (const action of ["quote", "decline", "accept", "complete", "cancel"] as const) {
        expect(canPerform(action, "customer", status)).toBe(false);
        expect(canPerform(action, "provider", status)).toBe(false);
      }
    }
    expect(() => nextServiceStatus("quote", "provider", "COMPLETED")).toThrow(AppError);
  });
});

describe("servicePriceLabel", () => {
  it("formats fixed, starting and quote-only prices", () => {
    expect(servicePriceLabel({ priceType: "FIXED", priceKobo: 750_000, priceUnit: "per point" })).toBe("₦7,500 per point");
    expect(servicePriceLabel({ priceType: "FROM", priceKobo: 35_000_000, priceUnit: null })).toBe("From ₦350,000");
    expect(servicePriceLabel({ priceType: "QUOTE", priceKobo: null })).toBe("Quote on request");
  });
});

describe("service validation", () => {
  const base = {
    title: "House wiring and rewiring",
    category: "electrical-installation",
    summary: "Full wiring for new builds and older homes.",
    description: "Includes a site visit, wiring plan, cabling, a distribution board and a test certificate.",
    areas: ["Lagos", "Ogun"],
  };

  it("requires a price unless the service is quoted after assessment", () => {
    expect(serviceSchema.safeParse({ ...base, priceType: "FIXED" }).success).toBe(false);
    expect(serviceSchema.safeParse({ ...base, priceType: "QUOTE" }).success).toBe(true);
    const fixed = serviceSchema.safeParse({ ...base, priceType: "FIXED", price: "85000" });
    expect(fixed.success && fixed.data.price).toBe(8_500_000);
  });

  it("needs at least one valid state and a known category", () => {
    expect(serviceSchema.safeParse({ ...base, priceType: "QUOTE", areas: [] }).success).toBe(false);
    expect(serviceSchema.safeParse({ ...base, priceType: "QUOTE", areas: "Atlantis" }).success).toBe(false);
    expect(serviceSchema.safeParse({ ...base, priceType: "QUOTE", areas: "Lagos" }).success).toBe(true);
    expect(serviceSchema.safeParse({ ...base, priceType: "QUOTE", category: "plumbing" }).success).toBe(false);
  });

  it("rejects quotes without a price or with a date in the past", () => {
    expect(quoteSchema.safeParse({ requestId: "r1", amount: "", note: "Labour only" }).success).toBe(false);
    expect(quoteSchema.safeParse({ requestId: "r1", amount: "40000", note: "Labour only", visitDate: "2020-01-01" }).success).toBe(false);
    expect(quoteSchema.safeParse({ requestId: "r1", amount: "40000", note: "Labour only" }).success).toBe(true);
  });
});
