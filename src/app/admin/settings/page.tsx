import { Info } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField } from "@/components/shared/form-field";
import { PageHeader, SectionCard } from "@/components/shared/misc";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { bpsToPercent, formatNaira, koboToNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { updateSettingsAction } from "@/server/actions/admin";
import { getSettings } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Settings" };

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}

function NairaInput({ name, defaultValue, placeholder, min = 0 }: { name: string; defaultValue: number | ""; placeholder?: string; min?: number }) {
  return (
    <div className="relative">
      <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm">₦</span>
      <Input
        id={name}
        name={name}
        type="number"
        inputMode="decimal"
        min={min}
        step="0.01"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="h-9 pl-6 tabular-nums"
      />
    </div>
  );
}

async function SettingsContent() {
  await requireAdmin();
  const s = await getSettings();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform settings"
        description={`Marketplace-wide rules for commission, shipping and payouts. Last updated ${formatDateTime(s.updatedAt)}.`}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ActionForm action={updateSettingsAction} className="space-y-6 lg:col-span-2">
          <SectionCard title="Commission" description="What Agatesedge earns on every sale.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                name="commissionPercent"
                label="Default commission (%)"
                required
                hint="Deducted from each vendor's product subtotal. Vendors with a custom rate keep it. 0–50%."
              >
                <div className="relative">
                  <Input
                    id="commissionPercent"
                    name="commissionPercent"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={50}
                    step="0.01"
                    required
                    defaultValue={bpsToPercent(s.commissionBps)}
                    className="h-9 pr-7 tabular-nums"
                  />
                  <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm">%</span>
                </div>
              </FormField>
            </div>
          </SectionCard>

          <SectionCard title="Shipping" description="Charged per vendor shipment at checkout.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                name="shippingFee"
                label="Flat shipping fee"
                required
                hint="Each vendor in a cart ships separately, so this is charged once per vendor."
              >
                <NairaInput name="shippingFee" defaultValue={koboToNaira(s.shippingFeeKobo)} />
              </FormField>
              <FormField
                name="freeShippingMin"
                label="Free shipping threshold"
                hint="If a vendor's subtotal reaches this amount, their shipment ships free. Leave blank to disable."
              >
                <NairaInput
                  name="freeShippingMin"
                  defaultValue={s.freeShippingMinKobo === null ? "" : koboToNaira(s.freeShippingMinKobo)}
                  placeholder="No free shipping"
                />
              </FormField>
            </div>
          </SectionCard>

          <SectionCard title="Vendor payouts" description="When and how much vendors can withdraw.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                name="holdDays"
                label="Hold period (days)"
                required
                hint="Days after delivery before sellers can withdraw earnings, to allow time for disputes. 0 to 60."
              >
                <Input
                  id="holdDays"
                  name="holdDays"
                  type="number"
                  min={0}
                  max={60}
                  step={1}
                  required
                  defaultValue={s.holdDays}
                  className="h-9 tabular-nums"
                />
              </FormField>
              <FormField
                name="minPayout"
                label="Minimum payout"
                required
                hint="Smallest amount a vendor can request (at least ₦100). Keeps transfer fees reasonable."
              >
                <NairaInput name="minPayout" defaultValue={koboToNaira(s.minPayoutKobo)} min={100} />
              </FormField>
            </div>
          </SectionCard>

          <SectionCard title="Catalog moderation">
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="autoApproveProducts"
                defaultChecked={s.autoApproveProducts}
                className="accent-primary mt-0.5 size-4"
              />
              <span className="space-y-0.5">
                <span className="block font-medium">Auto-approve new products</span>
                <span className="text-muted-foreground block text-xs">
                  When on, products vendors submit go live immediately instead of waiting in the review queue. Admins can still
                  take listings down afterwards.
                </span>
              </span>
            </label>
          </SectionCard>

          <div className="flex justify-end">
            <SubmitButton pendingText="Saving…" className="h-9 px-4">
              Save settings
            </SubmitButton>
          </div>
        </ActionForm>

        <div className="space-y-6">
          <SectionCard title="Current values">
            <dl className="space-y-2 text-sm">
              {[
                ["Commission", `${bpsToPercent(s.commissionBps)}%`],
                ["Shipping fee", formatNaira(s.shippingFeeKobo)],
                ["Free shipping from", s.freeShippingMinKobo === null ? "Disabled" : formatNaira(s.freeShippingMinKobo)],
                ["Hold period", `${s.holdDays} day${s.holdDays === 1 ? "" : "s"}`],
                ["Minimum payout", formatNaira(s.minPayoutKobo)],
                ["Product review", s.autoApproveProducts ? "Auto-approve" : "Manual review"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </SectionCard>
          <div className="bg-muted/50 text-muted-foreground flex gap-3 rounded-xl p-4 text-sm">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>
              Changes apply to new orders only. Commission and shipping are snapshotted on each order at checkout, so existing
              orders and vendor balances are never recalculated. Every change is recorded in the audit log.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
