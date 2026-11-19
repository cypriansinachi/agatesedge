import { Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TableCard } from "@/components/admin/admin-ui";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { TableToolbar } from "@/components/shared/table-toolbar";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { VendorStatus } from "@/generated/prisma/enums";
import { formatDate } from "@/lib/format";
import { requireAdmin } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { listVendors } from "@/server/services/vendor.service";
import { getEnumParam } from "../_lib/params";

export const metadata: Metadata = { title: "Vendors" };

const STATUSES = [VendorStatus.PENDING, VendorStatus.APPROVED, VendorStatus.SUSPENDED, VendorStatus.REJECTED] as const;
const LABELS: Record<VendorStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  SUSPENDED: "Suspended",
  REJECTED: "Rejected",
};

export default function AdminVendorsPage(props: PageProps<"/admin/vendors">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <VendorsContent {...props} />
    </Suspense>
  );
}

async function VendorsContent({ searchParams }: PageProps<"/admin/vendors">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = getEnumParam(sp, "status", STATUSES);
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.vendors });
  const table: TableContext = { basePath: "/admin/vendors", searchParams: sp };
  const data = await listVendors({ status, q, page, pageSize, orderBy });
  const allCount = Object.values(data.statusCounts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Vendors" description="Review store applications and manage approved sellers." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          basePath="/admin/vendors"
          current={status}
          keep={sp}
          tabs={[
            { label: "All", count: allCount },
            ...STATUSES.map((s) => ({ value: s, label: LABELS[s], count: data.statusCounts[s] ?? 0 })),
          ]}
        />
      </div>
      <TableToolbar searchPlaceholder="Store name or email" exportResource="admin-vendors" />

      {data.rows.length === 0 ? (
        <EmptyState
          icon={<Store />}
          title={q ? "No vendors match your search" : "No vendors here yet"}
          description={status === "PENDING" ? "New applications will appear here for review." : undefined}
        />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead table={table} column="store">Store</SortHead>
                  <SortHead table={table} column="owner">Owner</SortHead>
                  <SortHead table={table} column="email">Business email</SortHead>
                  <SortHead table={table} column="location">Location</SortHead>
                  <SortHead table={table} column="products" align="right">Products</SortHead>
                  <SortHead table={table} column="status">Status</SortHead>
                  <SortHead table={table} column="applied">Applied</SortHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger">
                {data.rows.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>
                      <Link href={`/admin/vendors/${v.id}`} className="font-medium hover:underline">
                        {v.storeName}
                      </Link>
                      <p className="text-muted-foreground text-xs">/{v.slug}</p>
                    </TableCell>
                    <TableCell>
                      <p>{v.user.name}</p>
                      <p className="text-muted-foreground text-xs">{v.user.email}</p>
                    </TableCell>
                    <TableCell>{v.businessEmail}</TableCell>
                    <TableCell>
                      {v.city}, {v.state}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{v._count.products}</TableCell>
                    <TableCell>
                      <StatusBadge status={v.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(v.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant={v.status === "PENDING" ? "default" : "outline"} size="sm" asChild>
                        <Link href={`/admin/vendors/${v.id}`}>{v.status === "PENDING" ? "Review" : "Manage"}</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
          <PaginationLinks
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            basePath="/admin/vendors"
            searchParams={sp} showPageSize
          />
        </>
      )}
    </div>
  );
}
