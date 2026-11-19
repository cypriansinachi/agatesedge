import { Ban, ShieldCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RoleBadge, TableCard } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { NativeSelect } from "@/components/shared/form-field";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { SortHead, type TableContext } from "@/components/shared/data-table";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { FilterSelect, TableToolbar } from "@/components/shared/table-toolbar";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { type Role, requireAdmin } from "@/lib/rbac";
import { parseTableQuery } from "@/lib/table";
import { ADMIN_SORTABLE } from "@/server/queries/admin-tables";
import { banUserAction, setRoleAction } from "@/server/actions/admin";
import { listUsers } from "@/server/services/admin.service";
import { getEnumParam } from "../_lib/params";

export const metadata: Metadata = { title: "Users" };

const ROLES: readonly Role[] = ["customer", "vendor", "admin"];
const ROLE_LABEL: Record<Role, string> = { customer: "Customer", vendor: "Vendor", admin: "Admin" };

export default function AdminUsersPage(props: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <UsersContent {...props} />
    </Suspense>
  );
}

async function UsersContent({ searchParams }: PageProps<"/admin/users">) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const role = getEnumParam(sp, "role", ROLES);
  const { q, page, pageSize, orderBy } = parseTableQuery(sp, { sortable: ADMIN_SORTABLE.users });
  const table: TableContext = { basePath: "/admin/users", searchParams: sp };
  const data = await listUsers({ q, role, page, pageSize, orderBy });

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Everyone with a Agatesedge account. Banning a user signs them out immediately." />

      <TableToolbar searchPlaceholder="Name or email" exportResource="admin-users">
        <FilterSelect param="role" label="Role" options={ROLES.map((r) => ({ value: r, label: r.charAt(0).toUpperCase() + r.slice(1) }))} />
      </TableToolbar>

      {data.rows.length === 0 ? (
        <EmptyState icon={<Users />} title="No users found" description={q ? "Try a different name or email." : undefined} />
      ) : (
        <>
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead table={table} column="name">User</SortHead>
                  <SortHead table={table} column="role">Role</SortHead>
                  <TableHead>Store</TableHead>
                  <SortHead table={table} column="orders" align="right">Orders</SortHead>
                  <SortHead table={table} column="joined">Joined</SortHead>
                  <TableHead>Change role</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger">
                {data.rows.map((u) => {
                  const isSelf = u.id === admin.id;
                  const currentRole = (u.role ?? "customer") as Role;
                  const canBeVendor = u.vendorProfile?.status === "APPROVED";
                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <p className="flex items-center gap-1.5 font-medium">
                          {u.name}
                          {isSelf && (
                            <Badge variant="outline" className="font-normal">
                              You
                            </Badge>
                          )}
                          {u.banned && <StatusBadge status="SUSPENDED" label="Banned" />}
                        </p>
                        <p className="text-muted-foreground text-xs">{u.email}</p>
                        {u.banned && u.banReason && (
                          <p className="max-w-56 truncate text-xs text-rose-700 dark:text-rose-400" title={u.banReason}>
                            {u.banReason}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={u.role} />
                      </TableCell>
                      <TableCell>
                        {u.vendorProfile ? (
                          <div className="flex flex-col items-start gap-0.5">
                            <Link
                              href={`/admin/vendors?q=${encodeURIComponent(u.vendorProfile.storeName)}`}
                              className="hover:underline"
                            >
                              {u.vendorProfile.storeName}
                            </Link>
                            <StatusBadge status={u.vendorProfile.status} />
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{u._count.orders}</TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(u.createdAt)}</TableCell>
                      <TableCell>
                        {isSelf ? (
                          <span className="text-muted-foreground text-xs">Can&apos;t change your own role</span>
                        ) : (
                          <ActionForm action={setRoleAction} className="flex items-center gap-1.5">
                            <input type="hidden" name="id" value={u.id} />
                            <NativeSelect
                              key={currentRole}
                              name="role"
                              defaultValue={currentRole}
                              aria-label={`Role for ${u.name}`}
                              className="h-7 w-28 px-2 text-xs"
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r} disabled={r === "vendor" && !canBeVendor && currentRole !== "vendor"}>
                                  {ROLE_LABEL[r]}
                                </option>
                              ))}
                            </NativeSelect>
                            <SubmitButton size="sm" variant="outline" pendingText="…">
                              Save
                            </SubmitButton>
                          </ActionForm>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {isSelf || currentRole === "admin" ? (
                          <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
                            <ShieldCheck className="size-3.5" /> Admin
                          </span>
                        ) : u.banned ? (
                          <ActionButton
                            action={banUserAction}
                            fields={{ id: u.id, banned: "false" }}
                            variant="outline"
                            size="sm"
                            confirm={{
                              title: `Unban ${u.name}?`,
                              description: "They will be able to sign in again.",
                              confirmLabel: "Unban",
                            }}
                          >
                            Unban
                          </ActionButton>
                        ) : (
                          <ReasonDialogButton
                            action={banUserAction}
                            fields={{ id: u.id, banned: "true" }}
                            variant="destructive"
                            size="sm"
                            title={`Ban ${u.name}`}
                            description="They are signed out of every device and cannot sign in until unbanned."
                            confirmLabel="Ban user"
                            placeholder="e.g. Fraudulent chargebacks"
                          >
                            <Ban /> Ban
                          </ReasonDialogButton>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableCard>
          <PaginationLinks page={data.page} pageSize={data.pageSize} total={data.total} basePath="/admin/users" searchParams={sp} showPageSize />
        </>
      )}
    </div>
  );
}
