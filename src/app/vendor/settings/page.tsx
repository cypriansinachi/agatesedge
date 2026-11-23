import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/misc";
import { CompressedImageInput } from "@/components/shared/image-input";
import { BankFields } from "@/components/vendor/bank-fields";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { bpsToPercent } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { NIGERIAN_STATES } from "@/lib/validators/common";
import { updateBankAction, updateStoreAction } from "@/server/actions/vendor";
import { getCachedBanks } from "@/server/queries/cached";
import { getSettings } from "@/server/services/settings.service";
import { pluralize } from "@/lib/format";

export const metadata: Metadata = { title: "Store settings" };

export default function VendorSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Store settings" description="Your public store profile and payout account." />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const { vendor } = await requireVendor();
  const [banks, settings] = await Promise.all([getCachedBanks(), getSettings()]);
  const commission = vendor.commissionBps ?? settings.commissionBps;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_380px]">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Store profile</CardTitle>
          <CardDescription>Shown on your public store page at /stores/{vendor.slug}</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={updateStoreAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField name="storeName" label="Store name" required>
              <Input id="storeName" name="storeName" defaultValue={vendor.storeName} required />
            </FormField>
            <FormField name="logo" label="Logo (optional)">
              <div className="flex items-center gap-3">
                {vendor.logoUrl && <Image src={vendor.logoUrl} alt="" width={36} height={36} className="rounded-md border object-cover" />}
                <CompressedImageInput id="logo" name="logo" />
              </div>
            </FormField>
            <FormField name="description" label="About your store" className="sm:col-span-2">
              <Textarea id="description" name="description" rows={4} defaultValue={vendor.description ?? ""} />
            </FormField>
            <FormField name="businessEmail" label="Business email" required>
              <Input id="businessEmail" name="businessEmail" type="email" defaultValue={vendor.businessEmail} required />
            </FormField>
            <FormField name="phone" label="Phone" required>
              <Input id="phone" name="phone" defaultValue={vendor.phone} required />
            </FormField>
            <FormField name="address" label="Business address" className="sm:col-span-2" required>
              <Input id="address" name="address" defaultValue={vendor.address} required />
            </FormField>
            <FormField name="city" label="City" required>
              <Input id="city" name="city" defaultValue={vendor.city} required />
            </FormField>
            <FormField name="state" label="State" required>
              <NativeSelect id="state" name="state" defaultValue={vendor.state} required>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField name="yearsExperience" label="Years of experience" hint="Shown on your services. Leave blank if you only sell products.">
              <Input id="yearsExperience" name="yearsExperience" type="number" min={0} max={60} defaultValue={vendor.yearsExperience ?? ""} />
            </FormField>
            <FormField name="qualifications" label="Qualifications and licences" hint="e.g. COREN registered · NEMSA licensed electrical installer">
              <Input id="qualifications" name="qualifications" maxLength={300} defaultValue={vendor.qualifications ?? ""} />
            </FormField>
            <div className="sm:col-span-2">
              <SubmitButton>Save profile</SubmitButton>
            </div>
          </ActionForm>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payout bank account</CardTitle>
            <CardDescription>
              Currently {vendor.bankName} · {vendor.accountName}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={updateBankAction} className="space-y-4">
              <BankFields
                banks={banks}
                defaults={{ bankCode: vendor.bankCode, accountNumber: vendor.accountNumber, accountName: vendor.accountName }}
              />
              <SubmitButton pendingText="Verifying…">Update bank account</SubmitButton>
            </ActionForm>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fees</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground space-y-1 text-sm">
            <p>
              Commission: <span className="text-foreground font-medium">{bpsToPercent(commission)}%</span> of product sales
              {vendor.commissionBps !== null ? " (custom rate)" : ""}
            </p>
            <p>
              Earnings hold period: <span className="text-foreground font-medium">{pluralize(settings.holdDays, "day")}</span> after delivery
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
