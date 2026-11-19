import { ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JsonDetails, TableCard } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { FilterSelect, TableToolbar } from "@/components/shared/table-toolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, timeAgo } from "@/lib/format";
import { requireAdmin } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { listAuditLogs } from "@/server/services/audit.service";
import { getEnumParam } from "../_lib/params";

export const metadata: Metadata = { title: "Audit log" };

const PREFIXES = [
  { value: "vendor.", label: "Vendors" },
  { value: "product.", label: "Products" },
  { value: "payout.", label: "Payouts" },
  { value: "order.", label: "Orders" },
  { value: "user.", label: "Users" },
  { value: "settings.", label: "Settings" },
  { value: "category.", label: "Categories" },
  { value: "brand.", label: "Brands" },
  { value: "review.", label: "Reviews" },
] as const;

function entityHref(entityType: string, entityId: string): string | undefined {
  switch (entityType) {
    case "VendorProfile":
      return `/admin/vendors/${entityId}`;
    case "Product":
      return `/admin/products/${entityId}`;
    case "Payout":
      return "/admin/payouts";
    case "Category":
      return "/admin/categories";
    case "Brand":
      return "/admin/brands";
    case "Review":
      return "/admin/reviews";
    case "PlatformSetting":
      return "/admin/settings";
    default:
      return undefined;
  }
}

export default function AdminAuditLogPage(props: PageProps<"/admin/audit-log">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <AuditLogContent {...props} />
    </Suspense>
  );
}

async function AuditLogContent({ searchParams }: PageProps<"/admin/audit-log">) {
  await requireAdmin();
  const sp = await searchParams;
  const action = getEnumParam(
    sp,
    "action",
    PREFIXES.map((p) => p.value),
  );
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.audit, defaultPageSize: 50 });
  const table: TableContext = { basePath: "/admin/audit-log", searchParams: sp };
  const data = await listAuditLogs({ page, pageSize, action, q, orderBy });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="An append-only record of every administrative and money-moving action, newest first."
      />

      <TableToolbar searchPlaceholder="Action, actor or entity id" exportResource="admin-audit">
        <FilterSelect param="action" label="Action" options={PREFIXES.map((p) => ({ value: p.value, label: p.label }))} />
        <p className="text-muted-foreground ml-auto text-sm tabular-nums">{data.total.toLocaleString()} entries</p>
      </TableToolbar>

      {data.rows.length === 0 ? (
        <EmptyState icon={<ScrollText />} title="No entries" description="Admin actions will be recorded here." />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead table={table} column="time">Time</SortHead>
                  <SortHead table={table} column="actor">Actor</SortHead>
                  <SortHead table={table} column="action">Action</SortHead>
                  <SortHead table={table} column="entity">Entity</SortHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger">
                {data.rows.map((log) => {
                  const href = entityHref(log.entityType, log.entityId);
                  return (
                    <TableRow key={log.id} className="align-top">
                      <TableCell className="align-top">
                        <p>{formatDateTime(log.createdAt)}</p>
                        <p className="text-muted-foreground text-xs">{timeAgo(log.createdAt)}</p>
                      </TableCell>
                      <TableCell className="align-top">
                        {log.actor ? (
                          <>
                            <p>{log.actor.name}</p>
                            <p className="text-muted-foreground text-xs">{log.actor.email}</p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">System</span>
                        )}
                      </TableCell>
                      <TableCell className="align-top">
                        <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{log.action}</code>
                      </TableCell>
                      <TableCell className="align-top">
                        <p className="text-sm">{log.entityType}</p>
                        {href ? (
                          <Link href={href} className="text-muted-foreground font-mono text-xs hover:underline">
                            {log.entityId}
                          </Link>
                        ) : (
                          <p className="text-muted-foreground font-mono text-xs">{log.entityId}</p>
                        )}
                      </TableCell>
                      <TableCell className="align-top whitespace-normal">
                        <JsonDetails value={log.metadata} summary="Metadata" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableCard>
          <PaginationLinks page={data.page} pageSize={data.pageSize} total={data.total} basePath="/admin/audit-log" searchParams={sp} showPageSize />
        </>
      )}
    </div>
  );
}
