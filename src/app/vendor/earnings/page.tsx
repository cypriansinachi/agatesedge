import { Clock, Landmark, TrendingUp, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, KpiCard, PageHeader } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { FilterSelect, TableToolbar } from "@/components/shared/table-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { cn } from "@/lib/utils";
import type { LedgerEntryType } from "@/generated/prisma/enums";
import { VENDOR_SORTABLE } from "@/server/queries/vendor-tables";
import { getVendorBalances, listLedgerEntries } from "@/server/services/ledger.service";
import { getSettings } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Earnings" };

const TYPE_LABEL: Record<string, string> = {
  SALE_CREDIT: "Sale",
  COMMISSION: "Commission",
  REVERSAL: "Reversal",
  PAYOUT_DEBIT: "Payout",
  PAYOUT_REVERSAL: "Payout returned",
  ADJUSTMENT: "Adjustment",
};

export default function EarningsPage(props: PageProps<"/vendor/earnings">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Earnings"
        description="Every naira in and out of your Agatesedge wallet."
        actions={
          <Button asChild>
            <Link href="/vendor/payouts">Withdraw funds</Link>
          </Button>
        }
      />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <Earnings {...props} />
      </Suspense>
    </div>
  );
}

async function Earnings({ searchParams }: PageProps<"/vendor/earnings">) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: VENDOR_SORTABLE.earnings });
  const table: TableContext = { basePath: "/vendor/earnings", searchParams: sp };
  const type = typeof sp.type === "string" && sp.type in TYPE_LABEL ? (sp.type as LedgerEntryType) : undefined;
  const [balances, ledger, settings] = await Promise.all([
    getVendorBalances(vendor.id),
    listLedgerEntries(vendor.id, page, pageSize, { orderBy, type, q }),
    getSettings(),
  ]);
  const filtered = Boolean(q || type);
  const now = new Date();

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Available to withdraw" value={formatNaira(balances.availableKobo)} icon={<Wallet />} tone="success" />
        <KpiCard label="On hold" value={formatNaira(balances.pendingKobo)} hint={`Released ${settings.holdDays} day(s) after delivery`} icon={<Clock />} tone="warning" />
        <KpiCard label="Lifetime net earnings" value={formatNaira(balances.lifetimeNetKobo)} hint="Sales − commission − reversals" icon={<TrendingUp />} />
        <KpiCard label="Paid out" value={formatNaira(balances.paidOutKobo)} hint={balances.inFlightPayoutKobo ? `${formatNaira(balances.inFlightPayoutKobo)} in progress` : undefined} icon={<Landmark />} />
      </div>

      <TableToolbar searchPlaceholder="Search description or order no." exportResource="vendor-earnings">
        <FilterSelect param="type" label="Type" options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} />
      </TableToolbar>

      {ledger.total === 0 ? (
        <EmptyState
          icon={<Wallet />}
          title={filtered ? "No transactions match" : "No transactions yet"}
          description={filtered ? "Try a different search or filter." : "Sales appear here as soon as customers pay."}
        />
      ) : (
        <Card className="gap-0 overflow-x-auto py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead table={table} column="date">Date</SortHead>
                <SortHead table={table} column="type">Type</SortHead>
                <TableHead>Description</TableHead>
                <TableHead>Availability</TableHead>
                <SortHead table={table} column="amount" align="right">Amount</SortHead>
              </TableRow>
            </TableHeader>
            <TableBody className="stagger">
              {ledger.rows.map((e) => {
                const available = e.availableAt && e.availableAt <= now;
                return (
                  <TableRow key={e.id}>
                    <TableCell className="text-muted-foreground text-sm whitespace-nowrap">{formatDateTime(e.createdAt)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{TYPE_LABEL[e.type] ?? e.type}</Badge>
                    </TableCell>
                    <TableCell className="max-w-sm">
                      {e.vendorOrder ? (
                        <Link href={`/vendor/orders/${e.vendorOrder.id}`} className="hover:underline">
                          {e.description}
                        </Link>
                      ) : (
                        e.description
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {available ? (
                        <span className="text-emerald-700 dark:text-emerald-400">Available</span>
                      ) : e.availableAt ? (
                        <span className="text-amber-700 dark:text-amber-400">From {formatDate(e.availableAt)}</span>
                      ) : (
                        <span className="text-muted-foreground">Held until delivery</span>
                      )}
                    </TableCell>
                    <TableCell className={cn("text-right font-medium tabular-nums", e.amountKobo < 0 ? "text-destructive" : "text-emerald-700 dark:text-emerald-400")}>
                      {e.amountKobo < 0 ? "−" : "+"}
                      {formatNaira(Math.abs(e.amountKobo))}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
      <PaginationLinks page={page} pageSize={ledger.pageSize} total={ledger.total} basePath="/vendor/earnings" searchParams={sp} showPageSize />
    </div>
  );
}
