"use client";

import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requestServiceAction } from "@/server/actions/services";

export interface RequestDefaults {
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
}

/** Customer's request to a specific provider. States are limited to the ones the provider covers. */
export function ServiceRequestForm({
  serviceId,
  slug,
  areas,
  defaults,
}: {
  serviceId: string;
  slug: string;
  areas: string[];
  defaults: RequestDefaults;
}) {
  const defaultState = defaults.state && areas.includes(defaults.state) ? defaults.state : areas.length === 1 ? areas[0] : "";
  const today = new Date().toISOString().slice(0, 10);
  return (
    <ActionForm action={requestServiceAction} className="space-y-4" successToast={false}>
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="returnTo" value={`/services/${slug}`} />
      <FormField name="details" label="What do you need done?" required>
        <Textarea
          id="details"
          name="details"
          rows={4}
          required
          minLength={20}
          maxLength={2000}
          placeholder="e.g. Rewire a 3-bedroom flat in Yaba and replace the distribution board. Power trips whenever the pumping machine starts."
        />
      </FormField>
      <FormField name="address" label="Address" required>
        <Input id="address" name="address" required minLength={5} defaultValue={defaults.address} autoComplete="street-address" />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField name="city" label="City / area" required>
          <Input id="city" name="city" required minLength={2} defaultValue={defaults.city} autoComplete="address-level2" />
        </FormField>
        <FormField name="state" label="State" required>
          <NativeSelect id="state" name="state" required defaultValue={defaultState}>
            <option value="" disabled>
              Select
            </option>
            {areas.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField name="contactPhone" label="Phone" required>
          <Input id="contactPhone" name="contactPhone" type="tel" required defaultValue={defaults.phone} autoComplete="tel" placeholder="0803 000 0000" />
        </FormField>
        <FormField name="preferredDate" label="Preferred date">
          <Input id="preferredDate" name="preferredDate" type="date" min={today} />
        </FormField>
      </div>
      <SubmitButton className="h-10 w-full" pendingText="Sending request…">
        Send request
      </SubmitButton>
      <p className="text-muted-foreground text-xs">
        The engineer sees your address and phone number so they can quote. Nothing is charged now: you agree the price on their quote and pay
        them directly when the job is done.
      </p>
    </ActionForm>
  );
}
