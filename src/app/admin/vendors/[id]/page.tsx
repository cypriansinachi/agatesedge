import { AlertTriangle, Ban, CheckCircle2, ExternalLink, RotateCcw, Wallet, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, DetailList, StatRow, TableCard } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField } from "@/components/shared/form-field";
import { EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/shared/misc";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDateTime, maskAccountNumber } from "@/lib/format";
import { bpsToPercent, formatNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import {
  approveVendorAction,
  rejectVendorAction,
  setCommissionAction,
  suspendVendorAction,
} from "@/server/actions/admin";
import { getVendorBalances } from "@/server/services/ledger.service";
import { listVendorPayouts } from "@/server/services/payout.service";
import { getSettings } from "@/server/services/settings.service";
import { getVendorForAdmin } from "@/server/services/vendor.service";

export const metadata: Metadata = { title: "Vendor" };

export default function AdminVendorPage(props: PageProps<"/admin/vendors/[id]">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <VendorContent {...props} />
    </Suspense>
  );
}

async function VendorContent({ params }: PageProps<"/admin/vendors/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const vendor = await getVendorForAdmin(id);
  if (!vendor) notFound();

  const [settings, balances, payouts] = await Promise.all([
    getSettings(),
    getVendorBalances(vendor.id),
    listVendorPayouts(vendor.id, { pageSize: 5 }).then((r) => r.rows),
  ]);
  const effectiveBps = vendor.commissionBps ?? settings.commissionBps;
  const hasOverride = vendor.commissionBps !== null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href="/admin/vendors">All vendors</BackLink>
        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-3">
              {vendor.storeName} <StatusBadge status={vendor.status} />
            </span>
          }
          description={
            <>
              Applied {formatDate(vendor.createdAt)} by {vendor.user.name}
              {vendor.approvedAt && <> · Approved {formatDate(vendor.approvedAt)}</>}
            </>
          }
          actions={
            vendor.status === "APPROVED" ? (
              <Button variant="outline" asChild>
                <Link href={`/stores/${vendor.slug}`} target="_blank">
                  <ExternalLink /> View public store
                </Link>
              </Button>
            ) : undefined
          }
        />
      </div>

      {vendor.statusReason && (vendor.status === "REJECTED" || vendor.status === "SUSPENDED") && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>{vendor.status === "REJECTED" ? "Application rejected" : "Store suspended"}</AlertTitle>
          <AlertDescription>{vendor.statusReason}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <SectionCard title="Business information">
            <DetailList
              items={[
                { label: "Store name", value: vendor.storeName },
                { label: "Store URL", value: <span className="font-mono text-xs">/stores/{vendor.slug}</span> },
                { label: "Business email", value: vendor.businessEmail },
                { label: "Phone", value: vendor.phone },
                { label: "Address", value: vendor.address, wide: true },
                { label: "City", value: vendor.city },
                { label: "State", value: vendor.state },
                { label: "CAC registration no.", value: vendor.businessRegNo },
                { label: "Products listed", value: vendor._count.products },
                { label: "About the store", value: vendor.description, wide: true },
              ]}
            />
          </SectionCard>

          <SectionCard title="Payout bank account" description="Verified with the bank when the vendor applied.">
            <DetailList
              items={[
                { label: "Bank", value: vendor.bankName },
                { label: "Bank code", value: <span className="font-mono">{vendor.bankCode}</span> },
                { label: "Account name", value: vendor.accountName },
                { label: "Account number", value: <span className="font-mono">{maskAccountNumber(vendor.accountNumber)}</span> },
              ]}
            />
          </SectionCard>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Recent payouts</h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin/payouts">All payouts</Link>
              </Button>
            </div>
            {payouts.length ? (
              <TableCard>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Requested</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payouts.slice(0, 5).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs">{p.reference}</TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(p.requestedAt)}</TableCell>
                        <TableCell>
                          <StatusBadge status={p.status} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatNaira(p.amountKobo)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableCard>
            ) : (
              <EmptyState icon={<Wallet />} title="No payouts yet" />
            )}
          </div>
        </div>

        <div className="space-y-6">
          <SectionCard title={vendor.status === "PENDING" ? "Review application" : "Store status"}>
            <div className="space-y-3">
              {vendor.status === "PENDING" && (
                <>
                  <p className="text-muted-foreground text-sm">
                    Check the business details and bank account before approving. Approved vendors can list products immediately.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <ActionButton
                      action={approveVendorAction}
                      fields={{ id: vendor.id }}
                      confirm={{
                        title: `Approve ${vendor.storeName}?`,
                        description: "The owner becomes a vendor and can start listing products.",
                        confirmLabel: "Approve vendor",
                      }}
                    >
                      <CheckCircle2 /> Approve
                    </ActionButton>
                    <ReasonDialogButton
                      action={rejectVendorAction}
                      fields={{ id: vendor.id }}
                      variant="destructive"
                      title="Reject application"
                      description="The applicant will see this reason and can re-apply."
                      confirmLabel="Reject application"
                      placeholder="e.g. Bank account name does not match the business name"
                    >
                      <XCircle /> Reject
                    </ReasonDialogButton>
                  </div>
                </>
              )}
              {vendor.status === "APPROVED" && (
                <>
                  <p className="text-muted-foreground text-sm">
                    Suspending hides all of this vendor&apos;s products from the storefront and blocks payouts.
                  </p>
                  <ReasonDialogButton
                    action={suspendVendorAction}
                    fields={{ id: vendor.id }}
                    variant="destructive"
                    title={`Suspend ${vendor.storeName}`}
                    description="The vendor is notified with this reason."
                    confirmLabel="Suspend store"
                    placeholder="e.g. Multiple customer complaints about counterfeit items"
                  >
                    <Ban /> Suspend store
                  </ReasonDialogButton>
                </>
              )}
              {vendor.status === "SUSPENDED" && (
                <>
                  <p className="text-muted-foreground text-sm">
                    Reinstating makes the store and its active products visible again.
                  </p>
                  <ActionButton
                    action={approveVendorAction}
                    fields={{ id: vendor.id }}
                    confirm={{
                      title: `Reinstate ${vendor.storeName}?`,
                      description: "The store and its active products become visible again.",
                      confirmLabel: "Reinstate",
                    }}
                  >
                    <RotateCcw /> Reinstate store
                  </ActionButton>
                </>
              )}
              {vendor.status === "REJECTED" && (
                <p className="text-muted-foreground text-sm">
                  This application was rejected. The applicant can update their details and re-apply from the Sell page.
                </p>
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Commission"
            description={
              <>
                Effective rate <span className="text-foreground font-medium tabular-nums">{bpsToPercent(effectiveBps)}%</span>{" "}
                {hasOverride ? "(custom)" : "(platform default)"}
              </>
            }
          >
            <ActionForm action={setCommissionAction} className="space-y-3">
              <input type="hidden" name="vendorId" value={vendor.id} />
              <FormField
                name="commissionPercent"
                label="Custom commission (%)"
                hint={`Leave blank to use the platform default (${bpsToPercent(settings.commissionBps)}%). Applies to new orders only.`}
              >
                <Input
                  id="commissionPercent"
                  name="commissionPercent"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min={0}
                  max={50}
                  defaultValue={hasOverride ? bpsToPercent(effectiveBps) : ""}
                  placeholder={`${bpsToPercent(settings.commissionBps)} (default)`}
                />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <SubmitButton size="sm">Save commission</SubmitButton>
              </div>
            </ActionForm>
            {hasOverride && (
              <div className="mt-2">
                <ActionButton
                  action={setCommissionAction}
                  fields={{ vendorId: vendor.id, commissionPercent: "" }}
                  variant="ghost"
                  size="sm"
                >
                  Reset to platform default
                </ActionButton>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Wallet" description="From the vendor ledger">
            <div className="space-y-2">
              <StatRow label="Available to withdraw" value={formatNaira(balances.availableKobo)} />
              <StatRow label="On hold" value={formatNaira(balances.pendingKobo)} />
              <StatRow label="Payouts in progress" value={formatNaira(balances.inFlightPayoutKobo)} />
              <StatRow label="Paid out (all time)" value={formatNaira(balances.paidOutKobo)} />
              <StatRow label="Lifetime net earnings" value={formatNaira(balances.lifetimeNetKobo)} emphasis />
            </div>
          </SectionCard>

          <SectionCard title="Owner account">
            <DetailList
              className="sm:grid-cols-1"
              items={[
                { label: "Name", value: vendor.user.name },
                { label: "Login email", value: vendor.user.email },
                { label: "Member since", value: formatDateTime(vendor.user.createdAt) },
                { label: "Shipments received", value: vendor._count.vendorOrders },
              ]}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/users?q=${encodeURIComponent(vendor.user.email)}`}>Manage user</Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/products?status=ALL&q=${encodeURIComponent(vendor.storeName)}`}>View products</Link>
              </Button>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
