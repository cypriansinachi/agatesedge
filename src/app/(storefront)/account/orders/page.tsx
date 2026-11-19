import { Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader, StatusBadge } from "@/components/shared/misc";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { ProductImage } from "@/components/shared/product-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";
import { ORDER_STATUS_LABEL } from "@/server/domain/order-state";
import { listCustomerOrders } from "@/server/services/order.service";

export const metadata: Metadata = { title: "My orders" };

export default function OrdersPage(props: PageProps<"/account/orders">) {
  return (
    <div className="space-y-6">
      <PageHeader title="My orders" description="Track payments and deliveries for every purchase." />
      <Suspense fallback={<div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>}>
        <OrdersList {...props} />
      </Suspense>
    </div>
  );
}

async function OrdersList({ searchParams }: PageProps<"/account/orders">) {
  const user = await requireUser("/account/orders");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total, pageSize } = await listCustomerOrders(user.id, page);

  if (total === 0) {
    return (
      <EmptyState
        icon={<Package />}
        title="No orders yet"
        description="When you place an order it will appear here."
        action={
          <Button asChild>
            <Link href="/products">Start shopping</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((order) => {
        const items = order.vendorOrders.flatMap((v) => v.items);
        return (
          <Card key={order.id} className="gap-0 py-0">
            <Link href={`/account/orders/${order.id}`} className="hover:bg-muted/30 flex flex-col gap-4 p-4 transition sm:flex-row sm:items-center">
              <div className="flex -space-x-3">
                {items.slice(0, 3).map((item, i) => (
                  <ProductImage key={i} src={item.productImage} alt={item.productName} className="size-14 rounded-lg border-2 border-background" sizes="56px" />
                ))}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{order.orderNumber}</span>
                  <StatusBadge status={order.status} label={ORDER_STATUS_LABEL[order.status]} />
                </div>
                <p className="text-muted-foreground line-clamp-1 text-sm">{items.map((i) => i.productName).join(", ")}</p>
                <p className="text-muted-foreground text-xs">
                  Placed {formatDate(order.createdAt)} · {order.vendorOrders.length} shipment{order.vendorOrders.length > 1 ? "s" : ""}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatNaira(order.totalKobo)}</p>
                <span className="text-primary text-sm">View details →</span>
              </div>
            </Link>
          </Card>
        );
      })}
      <PaginationLinks page={page} pageSize={pageSize} total={total} basePath="/account/orders" searchParams={sp} />
    </div>
  );
}
