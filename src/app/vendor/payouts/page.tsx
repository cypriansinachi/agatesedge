import { Landmark, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField } from "@/components/shared/form-field";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { FilterSelect, TableToolbar } from "@/components/shared/table-toolbar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, maskAccountNumber } from "@/lib/format";
import { formatNaira, koboToNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import type { PayoutStatus } from "@/generated/prisma/enums";
import { requestPayoutAction } from "@/server/actions/vendor";
import { getVendorBalances } from "@/server/services/ledger.service";
import { VENDOR_SORTABLE } from "@/server/queries/vendor-tables";
import { listVendorPayouts } from "@/server/services/payout.service";
import { getSettings } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Payouts" };

const STATUSES: PayoutStatus[] = ["REQUESTED", "PROCESSING", "PAID", "REJECTED", "FAILED"];

export default function PayoutsPage(props: PageProps<"/vendor/payouts">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Payouts" description="Withdraw your available balance to your bank account." />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <Payouts {...props} />
      </Suspense>
    </div>
  );
}

async function Payouts({ searchParams }: PageProps<"/vendor/payouts">) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.payouts });
  const table: TableContext = { basePath: "/vendor/payouts", searchParams: sp };
  const status = STATUSES.find((s) => s === sp.status);
  const [balances, history, settings] = await Promise.all([
    getVendorBalances(vendor.id),
    listVendorPayouts(vendor.id, { page, pageSize, status, q, orderBy }),
    getSettings(),
  ]);
  const payouts = history.rows;
  const canWithdraw = balances.availableKobo >= settings.minPayoutKobo;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="size-4" /> Request a payout
            </CardTitle>
            <CardDescription>
              Available balance: <span className="text-foreground font-semibold">{formatNaira(balances.availableKobo)}</span> · Minimum{" "}
              {formatNaira(settings.minPayoutKobo)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {canWithdraw ? (
              <ActionForm action={requestPayoutAction} className="space-y-4" resetOnSuccess>
                <FormField name="amount" label="Amount (₦)" hint="Funds are reserved immediately and sent after admin approval.">
                  <Input
                    id="amount"
                    name="amount"
                    type="number"
                    min={koboToNaira(settings.minPayoutKobo)}
                    max={koboToNaira(balances.availableKobo)}
                    step="0.01"
                    defaultValue={Math.floor(koboToNaira(balances.availableKobo))}
                    required
                  />
                </FormField>
                <SubmitButton pendingText="Requesting…">Request payout</SubmitButton>
              </ActionForm>
            ) : (
              <p className="text-muted-foreground text-sm">
                You need at least {formatNaira(settings.minPayoutKobo)} available to withdraw.{" "}
                {balances.pendingKobo > 0 && `${formatNaira(balances.pendingKobo)} will be released after delivery and the hold period.`}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="size-4" /> Payout account
            </CardTitle>
            <CardDescription>Payouts are sent by bank transfer via Flutterwave.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-medium">{vendor.accountName}</p>
            <p className="text-muted-foreground">
              {vendor.bankName} · {maskAccountNumber(vendor.accountNumber)}
            </p>
            <Link href="/vendor/settings" className="text-primary text-sm hover:underline">
              Change bank details
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 overflow-x-auto py-0">
        <CardHeader className="gap-3 py-4">
          <CardTitle className="text-base">Payout history</CardTitle>
          <TableToolbar searchPlaceholder="Search reference" exportResource="vendor-payouts">
            <FilterSelect
              param="status"
              label="Status"
              options={STATUSES.map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() }))}
            />
          </TableToolbar>
        </CardHeader>
        {payouts.length === 0 ? (
          <div className="p-6">
            <EmptyState title={q || status ? "No payouts match" : "No payouts yet"} />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead table={table} column="reference">Reference</SortHead>
                <SortHead table={table} column="requested">Requested</SortHead>
                <TableHead>Account</TableHead>
                <SortHead table={table} column="status">Status</SortHead>
                <TableHead>Note</TableHead>
                <SortHead table={table} column="amount" align="right">Amount</SortHead>
              </TableRow>
            </TableHeader>
            <TableBody className="stagger">
              {payouts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs">{p.reference}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDateTime(p.requestedAt)}</TableCell>
                  <TableCell className="text-sm">
                    {p.bankName} {maskAccountNumber(p.accountNumber)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground max-w-xs truncate text-sm">{p.note ?? "—"}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatNaira(p.amountKobo)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      <PaginationLinks page={page} pageSize={pageSize} total={history.total} basePath="/vendor/payouts" searchParams={sp} showPageSize />
    </div>
  );
}
