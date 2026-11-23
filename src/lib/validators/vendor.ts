import { z } from "zod";
import { emptyToUndefined, intInRange, nairaAmount, nigerianPhone, nigerianState, optionalText, requiredText } from "./common";

const bankFields = {
  bankCode: requiredText("Bank"),
  accountNumber: z
    .string({ error: "Account number is required" })
    .trim()
    .regex(/^\d{10}$/, "Account number must be 10 digits (NUBAN)"),
};

export const vendorApplicationSchema = z.object({
  storeName: requiredText("Store name", 3, 60),
  description: optionalText(1000),
  phone: nigerianPhone,
  businessEmail: z.string().trim().toLowerCase().pipe(z.email("Enter a valid business email")),
  address: requiredText("Business address", 5, 200),
  city: requiredText("City", 2, 80),
  state: nigerianState,
  businessRegNo: optionalText(30),
  ...bankFields,
});
export type VendorApplicationInput = z.infer<typeof vendorApplicationSchema>;

export const storeSettingsSchema = z.object({
  storeName: requiredText("Store name", 3, 60),
  description: optionalText(1000),
  phone: nigerianPhone,
  businessEmail: z.string().trim().toLowerCase().pipe(z.email("Enter a valid business email")),
  address: requiredText("Business address", 5, 200),
  city: requiredText("City", 2, 80),
  state: nigerianState,
  // Shown on the profile of stores that offer services.
  yearsExperience: z.preprocess(emptyToUndefined, intInRange("Years of experience", 0, 60).optional()),
  qualifications: optionalText(300),
});
export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

export const bankDetailsSchema = z.object(bankFields);

export const payoutRequestSchema = z.object({
  amount: nairaAmount("Amount", { min: 1 }),
});
