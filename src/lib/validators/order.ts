import { z } from "zod";
import { optionalText, requiredText } from "./common";

export const checkoutSchema = z.object({
  addressId: requiredText("Delivery address"),
  notes: optionalText(500),
});

export const shipSchema = z.object({
  vendorOrderId: requiredText("Order"),
  carrier: requiredText("Carrier", 2, 60),
  trackingNumber: requiredText("Tracking number", 3, 60),
});

export const cancelSchema = z.object({
  vendorOrderId: requiredText("Order"),
  reason: requiredText("Reason", 5, 300),
});

export const reviewSchema = z.object({
  orderItemId: requiredText("Order item"),
  rating: z.coerce.number().int().min(1, "Select a rating").max(5),
  title: optionalText(100),
  comment: requiredText("Review", 10, 2000),
});
