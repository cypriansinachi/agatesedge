import {
  Banknote,
  PackageSearch,
  Percent,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionNeededCard, TableCard } from "@/components/admin/admin-ui";
import { RevenueChart, TopBarChart } from "@/components/charts/revenue-chart";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, KpiCard, PageHeader, SectionCard, StatusBadge } from "@/components/shared/misc";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { timeAgo } from "@/lib/format";
import { formatNaira, formatNairaCompact } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { getAdminDashboard } from "@/server/services/analytics.service";
import { listAuditLogs } from "@/server/services/audit.service";
import { listAllOrders } from "@/server/services/order.service";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <AdminDashboard />
    </Suspense>
  );
}

async function AdminDashboard() {
  const admin = await requireAdmin();
  const [dash, recentOrders, recentActivity] = await Promise.all([
    getAdminDashboard(30),
    listAllOrders({ pageSize: 6 }),
    listAuditLogs({ pageSize: 6 }),
  ]);
  const { kpis } = dash;
  const last30 = dash.daily.reduce(
    (acc, d) => ({ revenue: acc.revenue + d.revenueKobo, commission: acc.commission + (d.commissionKobo ?? 0) }),
    { revenue: 0, commission: 0 },
  );
  const takeRate = kpis.gmvKobo ? (kpis.commissionKobo / kpis.gmvKobo) * 100 : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marketplace overview"
        description={`Welcome back, ${admin.name.split(" ")[0]}. Here's how Agatesedge is doing and what needs your attention.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/admin/orders">All orders</Link>
            </Button>
            <Button asChild>
              <Link href="/admin/settings">Platform settings</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="GMV" value={formatNairaCompact(kpis.gmvKobo)} hint="Paid & completed orders" icon={<TrendingUp />} />
        <KpiCard
          label="Commission earned"
          value={formatNairaCompact(kpis.commissionKobo)}
          hint={`${takeRate.toFixed(1)}% effective take rate`}
          icon={<Percent />}
          tone="success"
        />
        <KpiCard label="Paid orders" value={kpis.paidOrders.toLocaleString()} hint="All time" icon={<ShoppingBag />} />
        <KpiCard label="Customers" value={kpis.customers.toLocaleString()} hint="Registered shoppers" icon={<Users />} />
        <KpiCard label="Active vendors" value={kpis.activeVendors.toLocaleString()} hint="Approved stores" icon={<Store />} />
      </div>

      <section className="space-y-3">
        <h2 className="text-muted-foreground text-sm font-medium">Action needed</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ActionNeededCard
            href="/admin/vendors?status=PENDING"
            label="Vendor applications"
            count={kpis.pendingVendors}
            detail="Awaiting approval"
            icon={<Store />}
          />
          <ActionNeededCard
            href="/admin/products?status=PENDING_REVIEW"
            label="Products to review"
            count={kpis.pendingProducts}
            detail="Submitted by vendors"
            icon={<PackageSearch />}
          />
          <ActionNeededCard
            href="/admin/payouts?status=REQUESTED"
            label="Payout requests"
            count={kpis.pendingPayouts}
            detail={<span className="tabular-nums">{formatNaira(kpis.pendingPayoutKobo)} requested</span>}
            icon={<Wallet />}
          />
          <ActionNeededCard
            href="/admin/orders?refunds=1"
            label="Refunds required"
            count={kpis.refunds}
            detail="Cancelled after payment"
            icon={<RotateCcw />}
          />
        </div>
      </section>

      <SectionCard
        title="Sales — last 30 days"
        description={
          <>
            <span className="tabular-nums">{formatNaira(last30.revenue)}</span> fulfilled sales ·{" "}
            <span className="tabular-nums">{formatNaira(last30.commission)}</span> commission
          </>
        }
      >
        <RevenueChart data={dash.daily} showCommission />
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Top vendors" description="By product revenue (fulfilled orders)">
          {dash.topVendors.length ? (
            <TopBarChart data={dash.topVendors.map((v) => ({ name: v.storeName, valueKobo: v.revenueKobo }))} />
          ) : (
            <EmptyState icon={<Store />} title="No sales yet" description="Top-performing stores will show here." />
          )}
        </SectionCard>
        <SectionCard title="Sales by category" description="Top-level categories by revenue">
          {dash.categories.length ? (
            <TopBarChart data={dash.categories.map((c) => ({ name: c.category, valueKobo: c.revenueKobo }))} />
          ) : (
            <EmptyState icon={<Banknote />} title="No sales yet" description="Category performance will show here." />
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent orders</h2>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/orders">View all</Link>
            </Button>
          </div>
          {recentOrders.rows.length ? (
            <TableCard>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOrders.rows.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">
                          {o.orderNumber}
                        </Link>
                        <p className="text-muted-foreground text-xs">{timeAgo(o.createdAt)}</p>
                      </TableCell>
                      <TableCell>{o.user.name}</TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNaira(o.totalKobo)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>
          ) : (
            <EmptyState icon={<ShoppingBag />} title="No orders yet" />
          )}
        </div>
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent admin activity</h2>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/audit-log">Audit log</Link>
            </Button>
          </div>
          {recentActivity.rows.length ? (
            <ul className="bg-card divide-y rounded-xl text-sm ring-1 ring-foreground/10">
              {recentActivity.rows.map((log) => (
                <li key={log.id} className="flex items-start gap-3 px-4 py-3">
                  <ReceiptText className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      <span className="font-medium">{log.actor?.name ?? "System"}</span>{" "}
                      <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">{log.action}</code>
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {log.entityType} · {timeAgo(log.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<ReceiptText />} title="No activity yet" />
          )}
        </div>
      </div>
    </div>
  );
}
