import { HandCoins, Info, Send, Wallet, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PayoutStatus } from "@/generated/prisma/enums";
import { formatDate, maskAccountNumber, timeAgo } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { approvePayoutAction, rejectPayoutAction } from "@/server/actions/admin";
import { listPayouts } from "@/server/services/payout.service";
import { getEnumParam } from "../_lib/params";

export const metadata: Metadata = { title: "Payouts" };

const STATUSES = [
  PayoutStatus.REQUESTED,
  PayoutStatus.PROCESSING,
  PayoutStatus.PAID,
  PayoutStatus.REJECTED,
  PayoutStatus.FAILED,
] as const;
const LABELS: Record<PayoutStatus, string> = {
  REQUESTED: "Requested",
  PROCESSING: "Processing",
  PAID: "Paid",
  REJECTED: "Rejected",
  FAILED: "Failed",
};

export default function AdminPayoutsPage(props: PageProps<"/admin/payouts">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <PayoutsContent {...props} />
    </Suspense>
  );
}

async function PayoutsContent({ searchParams }: PageProps<"/admin/payouts">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = getEnumParam(sp, "status", STATUSES);
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.payouts });
  const table: TableContext = { basePath: "/admin/payouts", searchParams: sp };
  const data = await listPayouts({ status, q, page, pageSize, orderBy });
  const allCount = Object.values(data.statusCounts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Payouts" description="Approve vendor withdrawal requests and track transfers." />

      <Alert>
        <Info />
        <AlertTitle>Funds are reserved when a vendor requests a payout</AlertTitle>
        <AlertDescription>
          A request immediately debits the vendor&apos;s available balance, so the same money cannot be withdrawn twice. Paying
          via Flutterwave sends a bank transfer (it may stay <em>Processing</em> until the transfer webhook confirms it);
          &ldquo;Mark paid manually&rdquo; records a payment you made outside Agatesedge. Rejecting a request, or a failed transfer,
          returns the funds to the vendor&apos;s balance.
        </AlertDescription>
      </Alert>

      <FilterTabs
        basePath="/admin/payouts"
        current={status}
        keep={sp}
        tabs={[
          { label: "All", count: allCount },
          ...STATUSES.map((s) => ({ value: s, label: LABELS[s], count: data.statusCounts[s] ?? 0 })),
        ]}
      />

      <TableToolbar searchPlaceholder="Reference or store name" exportResource="admin-payouts" />

      {data.rows.length === 0 ? (
        <EmptyState
          icon={<Wallet />}
          title={status === "REQUESTED" ? "No payout requests waiting" : "No payouts here"}
          description="Vendors request payouts from their available balance in the Vendor Center."
        />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead table={table} column="vendor">Payout</SortHead>
                  <SortHead table={table} column="amount" align="right">Amount</SortHead>
                  <TableHead>Bank account</TableHead>
                  <SortHead table={table} column="requested">Requested</SortHead>
                  <SortHead table={table} column="status">Status</SortHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link href={`/admin/vendors/${p.vendor.id}`} className="font-medium hover:underline">
                        {p.vendor.storeName}
                      </Link>
                      <p className="text-muted-foreground text-xs">
                        <span className="font-mono">{p.reference}</span>
                        {p.method && <> · {p.method === "manual" ? "Manual" : "Flutterwave"}</>}
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatNaira(p.amountKobo)}</TableCell>
                    <TableCell>
                      <p>{p.bankName}</p>
                      <p className="text-muted-foreground text-xs">
                        {p.accountName} · <span className="font-mono">{maskAccountNumber(p.accountNumber)}</span>
                      </p>
                    </TableCell>
                    <TableCell>
                      <p>{formatDate(p.requestedAt)}</p>
                      <p className="text-muted-foreground text-xs">{timeAgo(p.requestedAt)}</p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                      {p.processedAt && (
                        <p className="text-muted-foreground mt-0.5 text-xs">{formatDate(p.processedAt)}</p>
                      )}
                      {p.note && (
                        <p className="text-muted-foreground mt-0.5 max-w-48 truncate text-xs" title={p.note}>
                          {p.note}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      {p.status === "REQUESTED" && (
                        <div className="ml-auto flex w-44 flex-col items-stretch gap-1.5 [&_button]:w-full">
                          <ActionButton
                            action={approvePayoutAction}
                            fields={{ id: p.id, method: "transfer" }}
                            size="sm"
                            confirm={{
                              title: `Send ${formatNaira(p.amountKobo)} to ${p.vendor.storeName}?`,
                              description: `A Flutterwave transfer will be sent to ${p.bankName} · ${p.accountName} (${maskAccountNumber(p.accountNumber)}).`,
                              confirmLabel: "Send transfer",
                            }}
                          >
                            <Send /> Pay via Flutterwave
                          </ActionButton>
                          <ActionButton
                            action={approvePayoutAction}
                            fields={{ id: p.id, method: "manual" }}
                            variant="outline"
                            size="sm"
                            confirm={{
                              title: "Mark as paid manually?",
                              description: `Only do this if you already sent ${formatNaira(p.amountKobo)} to the vendor outside Agatesedge. No transfer will be made.`,
                              confirmLabel: "Mark as paid",
                            }}
                          >
                            <HandCoins /> Mark paid manually
                          </ActionButton>
                          <ReasonDialogButton
                            action={rejectPayoutAction}
                            fields={{ id: p.id }}
                            variant="destructive"
                            size="sm"
                            title={`Reject payout ${p.reference}`}
                            description="The reserved funds are returned to the vendor's available balance and they are notified."
                            confirmLabel="Reject payout"
                            placeholder="e.g. Account name does not match the store owner. Please update your bank details."
                          >
                            <XCircle /> Reject
                          </ReasonDialogButton>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <PaginationLinks page={data.page} pageSize={data.pageSize} total={data.total} basePath="/admin/payouts" searchParams={sp} showPageSize />
        </>
      )}
    </div>
  );
}
