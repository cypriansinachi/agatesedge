/**
 * Order state machines. Kept free of I/O so they can be unit tested and
 * documented as UML state diagrams.
 */
import { AppError } from "@/lib/errors";

export type VendorOrderStatus = "AWAITING_PAYMENT" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "COMPLETED" | "PAYMENT_FAILED" | "CANCELLED";

export const VENDOR_ORDER_TRANSITIONS: Record<VendorOrderStatus, readonly VendorOrderStatus[]> = {
  AWAITING_PAYMENT: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransition(from: VendorOrderStatus, to: VendorOrderStatus): boolean {
  return VENDOR_ORDER_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: VendorOrderStatus, to: VendorOrderStatus): void {
  if (!canTransition(from, to)) {
    throw new AppError(`Cannot change shipment status from ${from} to ${to}`, "INVALID_TRANSITION", 409);
  }
}

export function isTerminal(status: VendorOrderStatus): boolean {
  return VENDOR_ORDER_TRANSITIONS[status].length === 0;
}

/**
 * Derives the parent order status from its vendor shipments.
 *  - any shipment awaiting payment  -> keep the current (unpaid) status
 *  - every shipment cancelled       -> CANCELLED
 *  - every shipment terminal        -> COMPLETED
 *  - otherwise                      -> PAID (in progress)
 */
export function deriveOrderStatus(current: OrderStatus, shipments: VendorOrderStatus[]): OrderStatus {
  if (shipments.length === 0) return current;
  if (shipments.every((s) => s === "CANCELLED")) return "CANCELLED";
  if (shipments.some((s) => s === "AWAITING_PAYMENT")) return current;
  if (shipments.every(isTerminal)) return "COMPLETED";
  return "PAID";
}

export const VENDOR_ORDER_STATUS_LABEL: Record<VendorOrderStatus, string> = {
  AWAITING_PAYMENT: "Awaiting payment",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Pending payment",
  PAID: "Paid",
  COMPLETED: "Completed",
  PAYMENT_FAILED: "Payment failed",
  CANCELLED: "Cancelled",
};
