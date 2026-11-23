import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { parseTableQuery, tableHref } from "@/lib/table";
import { cn } from "@/lib/utils";
import type { ServiceRequestStatus } from "@/generated/prisma/enums";
import { SERVICE_REQUEST_STATUS_LABEL } from "@/server/domain/service-request";
import { listVendorServiceRequests } from "@/server/services/service-request.service";

export const metadata: Metadata = { title: "Service requests" };

const TABS: Array<{ value?: ServiceRequestStatus; label: string }> = [
  { label: "All" },
  { value: "REQUESTED", label: "New" },
  { value: "QUOTED", label: "Quoted" },
  { value: "ACCEPTED", label: "Booked" },
  { value: "COMPLETED", label: "Completed" },
  { value: "DECLINED", label: "Declined" },
  { value: "CANCELLED", label: "Cancelled" },
];

export default function VendorServiceRequestsPage(props: PageProps<"/vendor/service-requests">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Service requests" description="Customers asking for your services. Reply quickly with a quote or a question." />
      <Suspense fallback={<DashboardPageSkeleton />}>
        <RequestsTable {...props} />
      </Suspense>
    </div>
  );
}

async function RequestsTable({ searchParams }: PageProps<"/vendor/service-requests">) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const status = TABS.find((t) => t.value === sp.status)?.value;
  const { q, page, pageSize } = parseTableQuery(sp);
  const { rows, total, statusCounts } = await listVendorServiceRequests(vendor.id, { status, q, page, pageSize });
  const all = Object.values(statusCounts).reduce((a, n) => a + (n ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <Link
            key={t.label}
            href={tableHref("/vendor/service-requests", sp, { status: t.value ?? null, page: null })}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm",
              t.value === status ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {t.label} <span className="opacity-70">({t.value ? (statusCounts[t.value] ?? 0) : all})</span>
          </Link>
        ))}
      </div>
      <TableToolbar searchPlaceholder="Search reference, customer or service" />

      {rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardList />}
          title="No requests here"
          description="When a customer requests one of your services it appears here, and you get a notification and an email."
        />
      ) : (
        <Card className="gap-0 overflow-x-auto py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Received</TableHead>
                <TableHead className="text-right">Quote</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.reference}</TableCell>
                  <TableCell className="max-w-64 truncate font-medium">{r.service.title}</TableCell>
                  <TableCell>{r.customer.name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                    {r.city}, {r.state}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">{formatDateTime(r.createdAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.quoteKobo != null ? formatNaira(r.quoteKobo) : "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} label={r.status === "REQUESTED" ? "New" : SERVICE_REQUEST_STATUS_LABEL[r.status]} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant={r.status === "REQUESTED" ? "default" : "ghost"} size="sm" asChild>
                      <Link href={`/vendor/service-requests/${r.id}`}>{r.status === "REQUESTED" ? "Reply" : "View"}</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/vendor/service-requests" searchParams={sp} showPageSize />
    </div>
  );
}
