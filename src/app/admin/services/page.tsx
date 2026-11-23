import { ClipboardList, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { getServiceCategory, servicePriceLabel } from "@/lib/service-categories";
import { parseTableQuery } from "@/lib/table";
import { reinstateServiceAction, suspendServiceAction } from "@/server/actions/services";
import { SERVICE_REQUEST_STATUS_LABEL } from "@/server/domain/service-request";
import { listAdminServices } from "@/server/services/service-listing.service";
import { listAdminServiceRequests } from "@/server/services/service-request.service";
import { getEnumParam, getParam } from "../_lib/params";

export const metadata: Metadata = { title: "Services" };

const SERVICE_STATUSES = ["ACTIVE", "PAUSED", "SUSPENDED"] as const;
const REQUEST_STATUSES = ["REQUESTED", "QUOTED", "ACCEPTED", "COMPLETED", "DECLINED", "CANCELLED"] as const;

export default function AdminServicesPage(props: PageProps<"/admin/services">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <ServicesContent {...props} />
    </Suspense>
  );
}

async function ServicesContent({ searchParams }: PageProps<"/admin/services">) {
  await requireAdmin();
  const sp = await searchParams;
  const view = getParam(sp, "view") === "requests" ? "requests" : "services";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services"
        description="Installation and repair services offered by approved providers, and the requests customers send them."
      />
      <FilterTabs
        basePath="/admin/services"
        param="view"
        current={view === "requests" ? "requests" : undefined}
        tabs={[
          { label: "Listings" },
          { value: "requests", label: "Requests" },
        ]}
      />
      {view === "requests" ? <RequestsTable sp={sp} /> : <ListingsTable sp={sp} />}
    </div>
  );
}

async function ListingsTable({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const { q, page, pageSize } = parseTableQuery(sp);
  const status = getEnumParam(sp, "status", SERVICE_STATUSES);
  const { rows, total, statusCounts } = await listAdminServices({ status, q, page, pageSize });
  const all = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4">
      <FilterTabs
        basePath="/admin/services"
        current={status}
        keep={sp}
        tabs={[
          { label: "All", count: all },
          { value: "ACTIVE", label: "Live", count: statusCounts.ACTIVE ?? 0 },
          { value: "PAUSED", label: "Paused", count: statusCounts.PAUSED ?? 0 },
          { value: "SUSPENDED", label: "Suspended", count: statusCounts.SUSPENDED ?? 0 },
        ]}
      />
      <TableToolbar searchPlaceholder="Service or provider" />
      {rows.length === 0 ? (
        <EmptyState icon={<Wrench />} title={q ? "No services match your search" : "No services yet"} />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Price</TableHead>
                <TableHead className="text-right">Requests</TableHead>
                <TableHead className="text-right">Jobs done</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="max-w-72">
                    {s.status === "ACTIVE" ? (
                      <Link href={`/services/${s.slug}`} className="block truncate font-medium hover:underline" title={s.title}>
                        {s.title}
                      </Link>
                    ) : (
                      <p className="truncate font-medium">{s.title}</p>
                    )}
                    <p className="text-muted-foreground text-xs">{getServiceCategory(s.category)?.short}</p>
                  </TableCell>
                  <TableCell>
                    <Link href={`/stores/${s.vendor.slug}`} className="hover:underline">
                      {s.vendor.storeName}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">{servicePriceLabel(s)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s._count.requests}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.jobsCompleted}</TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} label={s.status === "ACTIVE" ? "Live" : undefined} />
                    {s.status === "SUSPENDED" && s.statusReason && (
                      <p className="text-muted-foreground mt-1 max-w-48 truncate text-xs" title={s.statusReason}>
                        {s.statusReason}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {s.status === "SUSPENDED" ? (
                      <ActionButton action={reinstateServiceAction} fields={{ serviceId: s.id }} size="sm" variant="outline">
                        Reinstate
                      </ActionButton>
                    ) : (
                      <ReasonDialogButton
                        action={suspendServiceAction}
                        fields={{ serviceId: s.id }}
                        title="Suspend this service?"
                        description="It is hidden from customers and the provider is told why. Open requests are not affected."
                        confirmLabel="Suspend"
                        placeholder="e.g. Misleading description, unlicensed work"
                        size="sm"
                        variant="ghost"
                      >
                        Suspend
                      </ReasonDialogButton>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/admin/services" searchParams={sp} showPageSize />
    </div>
  );
}

async function RequestsTable({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const { page, pageSize } = parseTableQuery(sp);
  const status = getEnumParam(sp, "status", REQUEST_STATUSES);
  const { rows, total } = await listAdminServiceRequests({ status, page, pageSize });

  return (
    <div className="space-y-4">
      <FilterTabs
        basePath="/admin/services"
        current={status}
        keep={sp}
        tabs={[{ label: "All" }, ...REQUEST_STATUSES.map((s) => ({ value: s, label: SERVICE_REQUEST_STATUS_LABEL[s] }))]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={<ClipboardList />} title="No service requests" />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Received</TableHead>
                <TableHead className="text-right">Quote</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.reference}</TableCell>
                  <TableCell className="max-w-64 truncate">{r.service.title}</TableCell>
                  <TableCell>{r.vendor.storeName}</TableCell>
                  <TableCell>
                    <p>{r.customer.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {r.city}, {r.state}
                    </p>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm whitespace-nowrap">{formatDateTime(r.createdAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.quoteKobo != null ? formatNaira(r.quoteKobo) : "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} label={SERVICE_REQUEST_STATUS_LABEL[r.status]} />
                    {r.closeReason && (
                      <p className="text-muted-foreground mt-1 max-w-48 truncate text-xs" title={r.closeReason}>
                        {r.closeReason}
                      </p>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/admin/services" searchParams={sp} showPageSize />
    </div>
  );
}
