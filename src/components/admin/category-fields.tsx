"use client";

import { FormField, NativeSelect } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface CategoryDefaults {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  specTemplate: unknown;
  hasChildren: boolean;
}

const TEMPLATE_PLACEHOLDER = `[
  { "key": "ram", "label": "RAM", "type": "select", "options": ["4GB", "8GB"], "filterable": true },
  { "key": "battery", "label": "Battery", "type": "number", "unit": "mAh" }
]`;

/** Body of the create/edit category dialog (rendered inside FormDialogButton → saveCategoryAction). */
export function CategoryFields({
  category,
  parents,
}: {
  category?: CategoryDefaults;
  parents: Array<{ id: string; name: string }>;
}) {
  const template =
    category?.specTemplate && Array.isArray(category.specTemplate) && category.specTemplate.length
      ? JSON.stringify(category.specTemplate, null, 2)
      : "";
  const parentOptions = parents.filter((p) => p.id !== category?.id);

  return (
    <>
      {category && <input type="hidden" name="categoryId" value={category.id} />}
      <FormField name="name" label="Name" required>
        <Input id="name" name="name" defaultValue={category?.name} required minLength={2} maxLength={60} />
      </FormField>
      <FormField name="description" label="Description">
        <Textarea id="description" name="description" defaultValue={category?.description ?? ""} maxLength={300} rows={2} />
      </FormField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField name="icon" label="Icon" hint="Lucide icon name, e.g. Smartphone, Laptop, Cpu">
          <Input id="icon" name="icon" defaultValue={category?.icon ?? ""} maxLength={40} placeholder="Smartphone" />
        </FormField>
        <FormField name="sortOrder" label="Sort order" hint="Lower numbers appear first">
          <Input id="sortOrder" name="sortOrder" type="number" min={0} max={1000} step={1} defaultValue={category?.sortOrder ?? 0} />
        </FormField>
      </div>
      <FormField
        name="parentId"
        label="Parent category"
        hint={
          category?.hasChildren
            ? "This category has sub-categories, so it must stay top-level."
            : "Leave empty for a top-level category. Only two levels are supported."
        }
      >
        <NativeSelect id="parentId" name="parentId" defaultValue={category?.parentId ?? ""} disabled={category?.hasChildren}>
          <option value="">None (top-level)</option>
          {parentOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField
        name="specTemplate"
        label="Spec template (JSON)"
        hint={
          <>
            Fields vendors fill for products in this category. Types: <code>text</code>, <code>number</code>,{" "}
            <code>select</code> (with <code>options</code>). Leave empty to keep the current template.
          </>
        }
      >
        <Textarea
          id="specTemplate"
          name="specTemplate"
          defaultValue={template}
          rows={6}
          spellCheck={false}
          placeholder={TEMPLATE_PLACEHOLDER}
          className="max-h-72 font-mono text-xs"
        />
      </FormField>
      <label className="flex items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={category?.isActive ?? true}
          className="accent-primary mt-0.5 size-4"
        />
        <span>
          <span className="font-medium">Active</span>
          <span className="text-muted-foreground block text-xs">Inactive categories are hidden from shoppers and vendors.</span>
        </span>
      </label>
    </>
  );
}
