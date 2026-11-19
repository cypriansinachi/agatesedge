import { z } from "zod";
import { MAX_AMOUNT_KOBO, nairaToKobo } from "@/lib/money";

/** Empty strings from HTML forms become undefined. */
export const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const optionalText = (max = 500) => z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

export const requiredText = (label: string, min = 1, max = 200) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

/** HTML checkbox: "on" | "true" -> true, missing -> false. */
export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const nigerianPhone = z
  .string({ error: "Phone number is required" })
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => /^(\+?234|0)[789][01]\d{8}$/.test(v), "Enter a valid Nigerian phone number");

/** A Naira amount typed by a user, converted to integer kobo. */
export const nairaAmount = (label = "Amount", { min = 0 }: { min?: number } = {}) =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .min(min, `${label} must be at least ₦${min.toLocaleString()}`)
    .max(MAX_AMOUNT_KOBO / 100, `${label} cannot exceed ₦${(MAX_AMOUNT_KOBO / 100).toLocaleString()}`)
    .transform(nairaToKobo);

export const optionalNairaAmount = (label = "Amount") =>
  z.preprocess(emptyToUndefined, nairaAmount(label).optional());

export const intInRange = (label: string, min: number, max: number) =>
  z.coerce
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);

export const NIGERIAN_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River",
  "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano",
  "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo",
  "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara",
] as const;

export const nigerianState = z.enum(NIGERIAN_STATES, { error: "Select a state" });
