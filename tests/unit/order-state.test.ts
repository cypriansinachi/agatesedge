import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import {
  assertTransition,
  canTransition,
  deriveOrderStatus,
  isTerminal,
  type VendorOrderStatus,
} from "@/server/domain/order-state";

const ALL: VendorOrderStatus[] = ["AWAITING_PAYMENT", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

describe("vendor order (shipment) state machine", () => {
  it.each([
    ["AWAITING_PAYMENT", "PROCESSING"],
    ["AWAITING_PAYMENT", "CANCELLED"],
    ["PROCESSING", "SHIPPED"],
    ["PROCESSING", "CANCELLED"],
    ["SHIPPED", "DELIVERED"],
  ] as const)("allows %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
    expect(() => assertTransition(from, to)).not.toThrow();
  });

  it.each([
    ["AWAITING_PAYMENT", "SHIPPED"], // cannot ship before payment
    ["AWAITING_PAYMENT", "DELIVERED"],
    ["PROCESSING", "DELIVERED"], // cannot skip shipping
    ["SHIPPED", "CANCELLED"], // cannot cancel once shipped
    ["SHIPPED", "PROCESSING"],
    ["CANCELLED", "PROCESSING"],
    ["PROCESSING", "AWAITING_PAYMENT"],
  ] as const)("forbids %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it("forbids every transition out of a terminal state", () => {
    for (const from of ["DELIVERED", "CANCELLED"] as const) {
      expect(isTerminal(from)).toBe(true);
      for (const to of ALL) expect(canTransition(from, to)).toBe(false);
    }
    expect(isTerminal("SHIPPED")).toBe(false);
  });

  it("forbids self-transitions", () => {
    for (const s of ALL) expect(canTransition(s, s)).toBe(false);
  });

  it("assertTransition throws a 409 INVALID_TRANSITION AppError", () => {
    let caught: unknown;
    try {
      assertTransition("SHIPPED", "CANCELLED");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect(caught).toMatchObject({
      code: "INVALID_TRANSITION",
      status: 409,
      message: "Cannot change shipment status from SHIPPED to CANCELLED",
    });
  });
});

describe("deriveOrderStatus", () => {
  it("keeps the current status when there are no shipments", () => {
    expect(deriveOrderStatus("PENDING_PAYMENT", [])).toBe("PENDING_PAYMENT");
  });

  it("keeps the unpaid status while any shipment awaits payment", () => {
    expect(deriveOrderStatus("PENDING_PAYMENT", ["AWAITING_PAYMENT", "AWAITING_PAYMENT"])).toBe("PENDING_PAYMENT");
    expect(deriveOrderStatus("PAYMENT_FAILED", ["AWAITING_PAYMENT", "CANCELLED"])).toBe("PAYMENT_FAILED");
  });

  it("is CANCELLED when every shipment is cancelled", () => {
    expect(deriveOrderStatus("PAID", ["CANCELLED", "CANCELLED"])).toBe("CANCELLED");
    expect(deriveOrderStatus("PENDING_PAYMENT", ["CANCELLED"])).toBe("CANCELLED");
  });

  it("is COMPLETED when every shipment is delivered or cancelled", () => {
    expect(deriveOrderStatus("PAID", ["DELIVERED", "DELIVERED"])).toBe("COMPLETED");
    expect(deriveOrderStatus("PAID", ["DELIVERED", "CANCELLED"])).toBe("COMPLETED");
  });

  it("is PAID (in progress) while any shipment is processing or shipped", () => {
    expect(deriveOrderStatus("PAID", ["PROCESSING", "DELIVERED"])).toBe("PAID");
    expect(deriveOrderStatus("PAID", ["SHIPPED"])).toBe("PAID");
    expect(deriveOrderStatus("PAID", ["PROCESSING", "CANCELLED"])).toBe("PAID");
  });
});
