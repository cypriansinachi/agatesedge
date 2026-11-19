import type { CategoryOption } from "@/components/vendor/product-form";
import { parseSpecTemplate } from "../domain/specs";
import { listAllCategoriesFlat, listBrands } from "../services/catalog.service";

/** Categories (with spec templates) and brands for the vendor product form. */
export async function getProductFormOptions(): Promise<{ categories: CategoryOption[]; brands: Array<{ id: string; name: string }> }> {
  const [categories, brands] = await Promise.all([listAllCategoriesFlat(), listBrands()]);
  return {
    categories: categories
      .filter((c) => c.isActive)
      .map((c) => ({ id: c.id, name: c.name, parentId: c.parentId, specTemplate: parseSpecTemplate(c.specTemplate) })),
    brands: brands.map((b) => ({ id: b.id, name: b.name })),
  };
}
