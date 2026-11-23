"use client";

import { useState } from "react";
import { ActionForm, FieldError, SubmitButton } from "@/components/shared/action-form";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/errors";
import { koboToNaira } from "@/lib/money";
import { PRICE_TYPE_LABEL, SERVICE_CATEGORIES } from "@/lib/service-categories";
import { NIGERIAN_STATES } from "@/lib/validators/common";

export interface ServiceFormValues {
  id?: string;
  title: string;
  category: string;
  summary: string;
  description: string;
  priceType: "FIXED" | "FROM" | "QUOTE";
  priceKobo: number | null;
  priceUnit: string | null;
  duration: string | null;
  areas: string[];
}

export function ServiceForm({
  action,
  initial,
  submitLabel,
}: {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  initial: ServiceFormValues;
  submitLabel: string;
}) {
  const [priceType, setPriceType] = useState(initial.priceType);
  const [areas, setAreas] = useState<string[]>(initial.areas);
  const toggle = (state: string) => setAreas((a) => (a.includes(state) ? a.filter((s) => s !== state) : [...a, state]));

  return (
    <ActionForm action={action} className="space-y-6">
      {initial.id && <input type="hidden" name="serviceId" value={initial.id} />}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">The service</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField name="title" label="Title" required className="sm:col-span-2" hint="Say what you do and for whom, e.g. “House rewiring and distribution board upgrade”.">
            <Input id="title" name="title" defaultValue={initial.title} required minLength={5} maxLength={100} />
          </FormField>
          <FormField name="category" label="Category" required>
            <NativeSelect id="category" name="category" defaultValue={initial.category} required>
              <option value="" disabled>
                Select a category
              </option>
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField name="duration" label="Typical duration" hint="e.g. Same day, 2 to 3 days">
            <Input id="duration" name="duration" defaultValue={initial.duration ?? ""} maxLength={60} />
          </FormField>
          <FormField name="summary" label="Short summary" required className="sm:col-span-2" hint="One sentence shown on the service card.">
            <Input id="summary" name="summary" defaultValue={initial.summary} required minLength={10} maxLength={160} />
          </FormField>
          <FormField name="description" label="Full description" required className="sm:col-span-2" hint="What's included, what the customer should prepare, warranty on your work.">
            <Textarea id="description" name="description" rows={7} defaultValue={initial.description} required minLength={30} maxLength={4000} />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pricing</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField name="priceType" label="How do you price it?" required>
            <NativeSelect
              id="priceType"
              name="priceType"
              value={priceType}
              onChange={(e) => setPriceType(e.target.value as ServiceFormValues["priceType"])}
            >
              {Object.entries(PRICE_TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          {priceType !== "QUOTE" ? (
            <>
              <FormField name="price" label={priceType === "FROM" ? "Starting price (₦)" : "Price (₦)"} required>
                <Input
                  id="price"
                  name="price"
                  type="number"
                  min={1}
                  step="any"
                  inputMode="decimal"
                  defaultValue={initial.priceKobo != null ? koboToNaira(initial.priceKobo) : ""}
                  required
                />
              </FormField>
              <FormField name="priceUnit" label="Per (optional)" hint="e.g. per point, per visit, per unit">
                <Input id="priceUnit" name="priceUnit" defaultValue={initial.priceUnit ?? ""} maxLength={40} />
              </FormField>
            </>
          ) : (
            <p className="text-muted-foreground self-end text-sm sm:col-span-2">
              Customers see “Quote on request”. You send a price after reading their request or visiting the site.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">States you cover</CardTitle>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setAreas([...NIGERIAN_STATES])}>
              Select all
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAreas([])}>
              Clear
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <fieldset className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4 lg:grid-cols-5">
            <legend className="sr-only">States you cover</legend>
            {NIGERIAN_STATES.map((state) => (
              <label key={state} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="areas"
                  value={state}
                  checked={areas.includes(state)}
                  onChange={() => toggle(state)}
                  className="accent-primary size-4"
                />
                {state}
              </label>
            ))}
          </fieldset>
          <FieldError name="areas" />
          <p className="text-muted-foreground text-xs">Customers outside these states can&apos;t request this service.</p>
        </CardContent>
      </Card>

      <SubmitButton pendingText="Saving…">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
