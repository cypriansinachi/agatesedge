import { z } from "zod";
import { emptyToUndefined, intInRange, nairaAmount, optionalNairaAmount, optionalText, requiredText } from "./common";

export const productSchema = z
  .object({
    name: requiredText("Product name", 3, 120),
    categoryId: requiredText("Category"),
    brandId: z.preprocess(emptyToUndefined, z.string().optional()),
    shortDescription: optionalText(200),
    description: requiredText("Description", 20, 5000),
    price: nairaAmount("Price", { min: 1 }),
    compareAtPrice: optionalNairaAmount("Compare-at price"),
    stockQty: intInRange("Stock quantity", 0, 100_000),
    lowStockThreshold: intInRange("Low-stock threshold", 0, 1000),
    sku: optionalText(40),
    condition: z.enum(["NEW", "REFURBISHED", "USED"]),
    warrantyMonths: intInRange("Warranty", 0, 300),
    intent: z.enum(["draft", "submit"]).default("submit"),
  })
  .refine((d) => d.compareAtPrice == null || d.compareAtPrice > d.price, {
    message: "Compare-at price must be higher than the selling price",
    path: ["compareAtPrice"],
  });
export type ProductInput = z.infer<typeof productSchema>;

export const stockUpdateSchema = z.object({
  productId: z.string().min(1),
  stockQty: intInRange("Stock", 0, 100_000),
});
