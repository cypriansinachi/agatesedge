import { z } from "zod";
import { checkbox, nigerianPhone, nigerianState, optionalText, requiredText } from "./common";

/** Trim/lowercase first, then validate (z.email().trim() would validate before trimming). */
const emailField = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

export const signUpSchema = z
  .object({
    name: requiredText("Full name", 2, 80),
    email: emailField,
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Password is required"),
});

export const addressSchema = z.object({
  fullName: requiredText("Full name", 2, 80),
  phone: nigerianPhone,
  line1: requiredText("Address", 3, 200),
  line2: optionalText(200),
  city: requiredText("City", 2, 80),
  state: nigerianState,
  postalCode: optionalText(12),
  isDefault: checkbox,
});
export type AddressInput = z.infer<typeof addressSchema>;

export const profileSchema = z.object({
  name: requiredText("Full name", 2, 80),
});
