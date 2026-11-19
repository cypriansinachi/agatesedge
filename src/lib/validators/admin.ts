import { z } from "zod";
import { checkbox, emptyToUndefined, intInRange, nairaAmount, optionalNairaAmount, optionalText, requiredText } from "./common";

export const settingsSchema = z.object({
  commissionPercent: z.coerce.number().min(0, "Commission cannot be negative").max(50, "Commission cannot exceed 50%"),
  holdDays: intInRange("Hold period", 0, 60),
  shippingFee: nairaAmount("Shipping fee"),
  freeShippingMin: optionalNairaAmount("Free shipping threshold"),
  minPayout: nairaAmount("Minimum payout", { min: 100 }),
  autoApproveProducts: checkbox,
});

export const categorySchema = z.object({
  name: requiredText("Name", 2, 60),
  description: optionalText(300),
  icon: optionalText(40),
  parentId: z.preprocess(emptyToUndefined, z.string().optional()),
  sortOrder: intInRange("Sort order", 0, 1000).default(0),
  isActive: checkbox,
  specTemplate: z.preprocess(emptyToUndefined, z.string().optional()),
});

export const brandSchema = z.object({
  name: requiredText("Name", 1, 60),
});

export const reasonSchema = z.object({
  id: requiredText("Id"),
  reason: requiredText("Reason", 5, 300),
});

export const commissionOverrideSchema = z.object({
  vendorId: requiredText("Vendor"),
  commissionPercent: z.preprocess(emptyToUndefined, z.coerce.number().min(0).max(50).optional()),
});
