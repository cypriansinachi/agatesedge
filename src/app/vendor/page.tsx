import { AlertTriangle, Banknote, ClipboardList, PackageCheck, ShoppingBag, Star, TrendingUp, Wallet } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { RevenueChart, TopBarChart } from "@/components/charts/revenue-chart";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { EmptyState, KpiCard, PageHeader, SectionCard, StatusBadge } from "@/components/shared/misc";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { pluralize, timeAgo } from "@/lib/format";
import { formatNaira, formatNairaCompact } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { getVendorDashboard } from "@/server/services/analytics.service";
import { getVendorBalances } from "@/server/services/ledger.service";
import { countNewServiceRequests } from "@/server/services/service-request.service";

export default function VendorDashboardPage() {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <VendorDashboard />
    </Suspense>
  );
}

async function VendorDashboard() {
  const { vendor, user } = await requireVendor();
  const [dash, balances, newRequests] = await Promise.all([
    getVendorDashboard(vendor.id),
    getVendorBalances(vendor.id),
    countNewServiceRequests(vendor.id),
  ]);
  const { kpis } = dash;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user.name.split(" ")[0]}`}
        description={`Here's how ${vendor.storeName} is doing.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/stores/${vendor.slug}`}>View storefront</Link>
            </Button>
            <Button asChild>
              <Link href="/vendor/products/new">Add product</Link>
            </Button>
          </>
        }
      />

      {kpis.toShip > 0 && (
        <Alert>
          <PackageCheck />
          <AlertTitle>{pluralize(kpis.toShip, "order")} waiting to be shipped</AlertTitle>
          <AlertDescription>
            <Link href="/vendor/orders?status=PROCESSING" className="text-primary underline-offset-4 hover:underline">
              Open the order queue
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {newRequests > 0 && (
        <Alert>
          <ClipboardList />
          <AlertTitle>{pluralize(newRequests, "new service request")} waiting for a quote</AlertTitle>
          <AlertDescription>
            <Link href="/vendor/service-requests?status=REQUESTED" className="text-primary underline-offset-4 hover:underline">
              Reply to customers
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Gross sales" value={formatNairaCompact(kpis.revenueKobo)} hint={`${kpis.orders} paid orders`} icon={<TrendingUp />} />
        <KpiCard label="Available balance" value={formatNaira(balances.availableKobo)} hint={`${formatNaira(balances.pendingKobo)} on hold`} icon={<Wallet />} />
        <KpiCard label="Avg. order value" value={formatNaira(kpis.averageOrderKobo)} hint={`Net earned ${formatNairaCompact(kpis.netEarningsKobo)}`} icon={<Banknote />} />
        <KpiCard
          label="Rating"
          value={kpis.ratingCount ? kpis.ratingAvg.toFixed(1) : "—"}
          hint={`${kpis.ratingCount} reviews · ${kpis.activeProducts} live products`}
          icon={<Star />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard title="Sales in the last 30 days" description="Product revenue from paid orders" className="lg:col-span-2">
          <RevenueChart data={dash.daily} />
        </SectionCard>
        <SectionCard title="Top products" description="By revenue">
          {dash.topProducts.length ? (
            <TopBarChart data={dash.topProducts.map((p) => ({ name: p.name, valueKobo: p.revenueKobo }))} />
          ) : (
            <EmptyState title="No sales yet" description="Your best sellers will show here." />
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SectionCard
          title="Recent orders"
          className="lg:col-span-2"
          action={
            <Button variant="ghost" size="sm" asChild>
              <Link href="/vendor/orders">View all</Link>
            </Button>
          }
        >
          {dash.recentOrders.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dash.recentOrders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <Link href={`/vendor/orders/${o.id}`} className="font-medium hover:underline">
                        {o.order.orderNumber}
                      </Link>
                      <p className="text-muted-foreground text-xs">{timeAgo(o.createdAt)}</p>
                    </TableCell>
                    <TableCell>{o.order.user.name}</TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNaira(o.subtotalKobo)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState icon={<ShoppingBag />} title="No orders yet" description="Orders appear here once customers pay." />
          )}
        </SectionCard>
        <SectionCard title="Inventory health">
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Live products</span>
              <span className="font-medium">{kpis.activeProducts}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Low / out of stock</span>
              <span className={kpis.lowStock ? "font-medium text-amber-600 dark:text-amber-400" : "font-medium"}>{kpis.lowStock}</span>
            </div>
            {kpis.lowStock > 0 && (
              <Button variant="outline" size="sm" asChild className="w-full">
                <Link href="/vendor/inventory?low=1">
                  <AlertTriangle /> Restock items
                </Link>
              </Button>
            )}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
