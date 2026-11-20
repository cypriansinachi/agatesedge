import { FormField, NativeSelect } from "@/components/shared/form-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NIGERIAN_STATES } from "@/lib/validators/common";

export interface AddressDefaults {
  id?: string;
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  city?: string;
  state?: string;
  postalCode?: string | null;
  isDefault?: boolean;
}

/** Address inputs shared by checkout and the address book (used inside an ActionForm). */
export function AddressFields({ defaults = {} }: { defaults?: AddressDefaults }) {
  const p = defaults.id ? `${defaults.id}-` : "new-";
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {defaults.id && <input type="hidden" name="addressId" value={defaults.id} />}
      <FormField name="fullName" htmlFor={`${p}fullName`} label="Full name" required>
        <Input id={`${p}fullName`} name="fullName" defaultValue={defaults.fullName} required />
      </FormField>
      <FormField name="phone" htmlFor={`${p}phone`} label="Phone number" required>
        <Input id={`${p}phone`} name="phone" type="tel" placeholder="0803 123 4567" defaultValue={defaults.phone} required />
      </FormField>
      <FormField name="line1" htmlFor={`${p}line1`} label="Street address" className="sm:col-span-2" required>
        <Input id={`${p}line1`} name="line1" defaultValue={defaults.line1} required />
      </FormField>
      <FormField name="line2" htmlFor={`${p}line2`} label="Apartment, landmark (optional)" className="sm:col-span-2">
        <Input id={`${p}line2`} name="line2" defaultValue={defaults.line2 ?? ""} />
      </FormField>
      <FormField name="city" htmlFor={`${p}city`} label="City / Town" required>
        <Input id={`${p}city`} name="city" defaultValue={defaults.city} required />
      </FormField>
      <FormField name="state" htmlFor={`${p}state`} label="State" required>
        <NativeSelect id={`${p}state`} name="state" defaultValue={defaults.state ?? ""} required>
          <option value="" disabled>
            Select state
          </option>
          {NIGERIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField name="postalCode" htmlFor={`${p}postalCode`} label="Postal code (optional)">
        <Input id={`${p}postalCode`} name="postalCode" defaultValue={defaults.postalCode ?? ""} />
      </FormField>
      <Label className="flex items-center gap-2 self-end pb-2 font-normal">
        <Checkbox name="isDefault" defaultChecked={defaults.isDefault} /> Set as default address
      </Label>
    </div>
  );
}
