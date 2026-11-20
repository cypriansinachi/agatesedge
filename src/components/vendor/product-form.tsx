"use client";

import { ImagePlus, X } from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { compressInputFiles, MAX_FORM_UPLOAD_BYTES } from "@/lib/client-image";
import type { SpecField } from "@/server/domain/specs";

export interface CategoryOption {
  id: string;
  name: string;
  parentId: string | null;
  specTemplate: SpecField[];
}

export interface ProductDefaults {
  id: string;
  name: string;
  categoryId: string;
  brandId: string | null;
  shortDescription: string | null;
  description: string;
  priceNaira: number;
  compareAtNaira: number | null;
  stockQty: number;
  lowStockThreshold: number;
  sku: string | null;
  condition: "NEW" | "REFURBISHED" | "USED";
  warrantyMonths: number;
  specs: Record<string, string>;
  status: string;
  images: Array<{ id: string; url: string }>;
}

const MAX_IMAGES = 6;

export function ProductForm({
  action,
  categories,
  brands,
  defaults,
}: {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  categories: CategoryOption[];
  brands: Array<{ id: string; name: string }>;
  defaults?: ProductDefaults;
}) {
  const [categoryId, setCategoryId] = useState(defaults?.categoryId ?? "");
  const [previews, setPreviews] = useState<string[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [tooLarge, setTooLarge] = useState(false);
  const [removed, setRemoved] = useState<string[]>([]);

  const parents = categories.filter((c) => !c.parentId);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);

  const template = useMemo(() => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return [];
    if (cat.specTemplate.length) return cat.specTemplate;
    return categories.find((c) => c.id === cat.parentId)?.specTemplate ?? [];
  }, [categories, categoryId]);

  const keptImages = (defaults?.images ?? []).filter((i) => !removed.includes(i.id));
  const isLive = defaults?.status === "ACTIVE";

  return (
    <ActionForm action={action} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
      {defaults && <input type="hidden" name="productId" value={defaults.id} />}
      {removed.map((id) => (
        <input key={id} type="hidden" name="removeImageIds" value={id} />
      ))}

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic information</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField name="name" label="Product name" className="sm:col-span-2" required>
              <Input id="name" name="name" defaultValue={defaults?.name} placeholder="e.g. Samsung Galaxy A15 128GB" required minLength={3} />
            </FormField>
            <FormField name="categoryId" label="Category" required>
              <NativeSelect id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                <option value="" disabled>
                  Select a category
                </option>
                {parents.map((p) => {
                  const kids = childrenOf(p.id);
                  return kids.length ? (
                    <optgroup key={p.id} label={p.name}>
                      {kids.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  );
                })}
              </NativeSelect>
            </FormField>
            <FormField name="brandId" label="Brand">
              <NativeSelect id="brandId" name="brandId" defaultValue={defaults?.brandId ?? ""}>
                <option value="">No brand / generic</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField name="shortDescription" label="Short summary" className="sm:col-span-2" hint="One line shown under the title.">
              <Input id="shortDescription" name="shortDescription" defaultValue={defaults?.shortDescription ?? ""} maxLength={200} />
            </FormField>
            <FormField name="description" label="Full description" className="sm:col-span-2" required hint="Features, what's in the box, warranty terms (min. 20 characters).">
              <Textarea id="description" name="description" rows={7} defaultValue={defaults?.description} required minLength={20} />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Specifications</CardTitle>
            <CardDescription>Fields depend on the category and power the storefront filters.</CardDescription>
          </CardHeader>
          <CardContent>
            {template.length === 0 ? (
              <p className="text-muted-foreground text-sm">Select a category to see its specification fields.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {template.map((field) => (
                  <FormField key={`${categoryId}-${field.key}`} name={`spec.${field.key}`} label={field.unit ? `${field.label} (${field.unit})` : field.label}>
                    {field.type === "select" ? (
                      <NativeSelect id={`spec.${field.key}`} name={`spec.${field.key}`} defaultValue={defaults?.specs[field.key] ?? ""}>
                        <option value="">—</option>
                        {field.options?.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </NativeSelect>
                    ) : (
                      <Input
                        id={`spec.${field.key}`}
                        name={`spec.${field.key}`}
                        type={field.type === "number" ? "number" : "text"}
                        step="any"
                        defaultValue={defaults?.specs[field.key] ?? ""}
                      />
                    )}
                  </FormField>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Images</CardTitle>
            <CardDescription>Up to {MAX_IMAGES} JPG, PNG or WEBP images, 4MB each. The first image is the cover.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {keptImages.map((img) => (
                <div key={img.id} className="group relative aspect-square overflow-hidden rounded-lg border">
                  <Image src={img.url} alt="" fill sizes="120px" unoptimized={img.url.endsWith(".svg")} className="object-cover" />
                  <button
                    type="button"
                    onClick={() => setRemoved((r) => [...r, img.id])}
                    className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"
                    aria-label="Remove image"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {previews.map((src) => (
                <div key={src} className="relative aspect-square overflow-hidden rounded-lg border border-dashed">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="size-full object-cover" />
                  <span className="bg-primary absolute bottom-1 left-1 rounded px-1 text-[10px] text-white">New</span>
                </div>
              ))}
            </div>
            <label
              className={cn(
                "hover:bg-muted/50 flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-sm",
                keptImages.length + previews.length >= MAX_IMAGES && "pointer-events-none opacity-50",
              )}
            >
              <ImagePlus className="text-muted-foreground size-6" />
              <span>{preparing ? "Optimising images…" : "Click to add images"}</span>
              <input
                type="file"
                name="images"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="sr-only"
                onChange={async (e) => {
                  const input = e.currentTarget;
                  setPreparing(true);
                  // Resize/re-encode in the browser so the upload fits hosting body limits.
                  const files = await compressInputFiles(input, MAX_IMAGES - keptImages.length);
                  setPreparing(false);
                  const total = files.reduce((sum, f) => sum + f.size, 0);
                  setTooLarge(total > MAX_FORM_UPLOAD_BYTES);
                  setPreviews(files.map((f) => URL.createObjectURL(f)));
                }}
              />
            </label>
            {tooLarge && (
              <p className="text-destructive text-sm">
                These images are still too large to upload together. Add fewer photos at a time.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6 lg:sticky lg:top-20">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pricing & stock</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FormField name="price" label="Selling price (₦)" required>
              <Input id="price" name="price" type="number" min={1} step="0.01" defaultValue={defaults?.priceNaira} required />
            </FormField>
            <FormField name="compareAtPrice" label="Compare-at price (₦)" hint="Optional original price, shown struck through.">
              <Input id="compareAtPrice" name="compareAtPrice" type="number" min={0} step="0.01" defaultValue={defaults?.compareAtNaira ?? ""} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField name="stockQty" label="Stock" required>
                <Input id="stockQty" name="stockQty" type="number" min={0} defaultValue={defaults?.stockQty ?? 0} required />
              </FormField>
              <FormField name="lowStockThreshold" label="Low-stock alert">
                <Input id="lowStockThreshold" name="lowStockThreshold" type="number" min={0} defaultValue={defaults?.lowStockThreshold ?? 5} />
              </FormField>
            </div>
            <FormField name="sku" label="SKU" hint="Your internal stock code (unique per store).">
              <Input id="sku" name="sku" defaultValue={defaults?.sku ?? ""} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField name="condition" label="Condition">
                <NativeSelect id="condition" name="condition" defaultValue={defaults?.condition ?? "NEW"}>
                  <option value="NEW">New</option>
                  <option value="REFURBISHED">Refurbished</option>
                  <option value="USED">Used</option>
                </NativeSelect>
              </FormField>
              <FormField name="warrantyMonths" label="Warranty (months)">
                <Input id="warrantyMonths" name="warrantyMonths" type="number" min={0} max={300} defaultValue={defaults?.warrantyMonths ?? 0} />
              </FormField>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2">
            <SubmitButton name="intent" value="submit" className="h-10 w-full" pendingText="Saving…">
              {defaults ? (isLive ? "Save changes" : "Save & submit for review") : "Submit for review"}
            </SubmitButton>
            {!isLive && (
              <SubmitButton name="intent" value="draft" variant="outline" className="h-10 w-full" pendingText="Saving…">
                Save as draft
              </SubmitButton>
            )}
            <p className="text-muted-foreground text-xs">
              New products are reviewed by an administrator before going live. Changes to live products publish immediately.
            </p>
          </CardContent>
        </Card>
      </div>
    </ActionForm>
  );
}
