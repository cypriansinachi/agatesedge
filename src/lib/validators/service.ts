import { z } from "zod";
import { SERVICE_CATEGORY_SLUGS } from "@/lib/service-categories";
import {
  emptyToUndefined,
  intInRange,
  NIGERIAN_STATES,
  nairaAmount,
  nigerianPhone,
  nigerianState,
  optionalNairaAmount,
  optionalText,
  requiredText,
} from "./common";

/** An HTML date input ("2026-12-01"), optional, never in the past. */
const futureDate = (label: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} is not a valid date`)
      .transform((v) => new Date(`${v}T09:00:00`))
      .refine((d) => d.getTime() >= new Date().setHours(0, 0, 0, 0), `${label} cannot be in the past`)
      .optional(),
  );

const toArray = (v: unknown) => (v === undefined || v === "" ? [] : Array.isArray(v) ? v : [v]);

export const serviceSchema = z
  .object({
    title: requiredText("Title", 5, 100),
    category: z.enum(SERVICE_CATEGORY_SLUGS, { error: "Select a category" }),
    summary: requiredText("Short summary", 10, 160),
    description: requiredText("Description", 30, 4000),
    priceType: z.enum(["FIXED", "FROM", "QUOTE"], { error: "Select how you price this service" }),
    price: optionalNairaAmount("Price"),
    priceUnit: optionalText(40),
    duration: optionalText(60),
    areas: z.preprocess(toArray, z.array(z.enum(NIGERIAN_STATES)).min(1, "Select at least one state you cover")),
  })
  .superRefine((v, ctx) => {
    if (v.priceType !== "QUOTE" && !v.price) {
      ctx.addIssue({ code: "custom", path: ["price"], message: "Enter a price, or choose \"Quote after assessment\"" });
    }
  });
export type ServiceInput = z.infer<typeof serviceSchema>;

export const serviceRequestSchema = z.object({
  serviceId: requiredText("Service"),
  details: requiredText("Job description", 20, 2000),
  address: requiredText("Address", 5, 200),
  city: requiredText("City", 2, 80),
  state: nigerianState,
  contactPhone: nigerianPhone,
  preferredDate: futureDate("Preferred date"),
});
export type ServiceRequestInput = z.infer<typeof serviceRequestSchema>;

export const quoteSchema = z.object({
  requestId: requiredText("Request"),
  amount: nairaAmount("Quote", { min: 1 }),
  note: requiredText("Message to the customer", 5, 1000),
  visitDate: futureDate("Visit date"),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export const serviceMessageSchema = z.object({
  requestId: requiredText("Request"),
  body: requiredText("Message", 1, 2000),
});

export const closeRequestSchema = z.object({
  requestId: requiredText("Request"),
  reason: requiredText("Reason", 5, 500),
});

export const serviceReviewSchema = z.object({
  requestId: requiredText("Request"),
  rating: intInRange("Rating", 1, 5),
  comment: requiredText("Review", 10, 1000),
});
