import { ArrowLeft, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, FormDialogButton, ReasonDialogButton } from "@/components/shared/action-button";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { StatusBadge } from "@/components/shared/misc";
import { OrderTimeline } from "@/components/shared/order-timeline";
import { ProductImage } from "@/components/shared/product-image";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { formatDateTime, pluralize } from "@/lib/format";
import { bpsToPercent, formatNaira } from "@/lib/money";
import { requireVendor } from "@/lib/rbac";
import { deliverOrderAction, shipOrderAction, vendorCancelOrderAction } from "@/server/actions/vendor";
import { VENDOR_ORDER_STATUS_LABEL } from "@/server/domain/order-state";
import { getVendorOrder } from "@/server/services/order.service";
import { getSettings } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Order details" };

const CARRIERS = ["GIG Logistics", "DHL", "Kwik Delivery", "Sendbox", "FedEx", "Own dispatch rider"];

interface ShippingAddress {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  city?: string;
  state?: string;
}

export default function VendorOrderPage(props: PageProps<"/vendor/orders/[id]">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <VendorOrder {...props} />
    </Suspense>
  );
}

async function VendorOrder({ params }: PageProps<"/vendor/orders/[id]">) {
  const { vendor } = await requireVendor();
  const { id } = await params;
  const [vo, settings] = await Promise.all([getVendorOrder(vendor.id, id), getSettings()]);
  if (!vo) notFound();
  const address = vo.order.shippingAddress as ShippingAddress;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/vendor/orders" className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> All orders
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Order {vo.order.orderNumber}</h1>
            <StatusBadge status={vo.status} label={VENDOR_ORDER_STATUS_LABEL[vo.status]} />
          </div>
          <div className="flex flex-wrap gap-2">
            {vo.status === "PROCESSING" && (
              <>
                <FormDialogButton
                  action={shipOrderAction}
                  title="Mark as shipped"
                  description="Add the courier and tracking number. The customer will be notified."
                  trigger={
                    <>
                      <Truck /> Mark as shipped
                    </>
                  }
                  submitLabel="Confirm shipment"
                >
                  <input type="hidden" name="vendorOrderId" value={vo.id} />
                  <FormField name="carrier" label="Courier" required>
                    <NativeSelect id="carrier" name="carrier" required defaultValue="">
                      <option value="" disabled>
                        Select courier
                      </option>
                      {CARRIERS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>
                  <FormField name="trackingNumber" label="Tracking number" required>
                    <Input id="trackingNumber" name="trackingNumber" required minLength={3} />
                  </FormField>
                </FormDialogButton>
                <ReasonDialogButton
                  action={vendorCancelOrderAction}
                  fields={{ vendorOrderId: vo.id }}
                  title="Cancel this order?"
                  description="Stock will be restored and the customer refunded for your items. Frequent cancellations may affect your store."
                  confirmLabel="Cancel order"
                  placeholder="e.g. Item damaged, out of stock"
                  variant="destructive"
                >
                  Cancel order
                </ReasonDialogButton>
              </>
            )}
            {vo.status === "SHIPPED" && (
              <ActionButton
                action={deliverOrderAction}
                fields={{ vendorOrderId: vo.id }}
                confirm={{
                  title: "Mark as delivered?",
                  description: `Only do this once the courier confirms delivery. Your earnings become withdrawable after ${pluralize(settings.holdDays, "day")}.`,
                  confirmLabel: "Mark delivered",
                }}
              >
                Mark as delivered
              </ActionButton>
            )}
          </div>
        </div>
        <p className="text-muted-foreground text-sm">
          Placed {formatDateTime(vo.order.createdAt)}
          {vo.order.paidAt ? ` · Paid ${formatDateTime(vo.order.paidAt)}` : ""}
        </p>
      </div>

      {vo.status === "PROCESSING" && (
        <Alert>
          <Truck />
          <AlertTitle>Ready to ship</AlertTitle>
          <AlertDescription>Package the items below and hand them to a courier, then mark the order as shipped.</AlertDescription>
        </Alert>
      )}
      {vo.status === "CANCELLED" && (
        <Alert variant="destructive">
          <AlertTitle>Cancelled</AlertTitle>
          <AlertDescription>{vo.cancelReason}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Items to ship</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {vo.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <ProductImage src={item.productImage} alt={item.productName} className="size-14 shrink-0" sizes="56px" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 font-medium">{item.productName}</p>
                      <p className="text-muted-foreground text-xs">
                        SKU {item.product?.sku ?? "—"} · {formatNaira(item.unitPriceKobo)} each
                      </p>
                    </div>
                    <span className="bg-muted rounded-md px-2 py-1 text-sm font-semibold">× {item.quantity}</span>
                    <span className="w-28 text-right tabular-nums">{formatNaira(item.lineTotalKobo)}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tracking</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {vo.trackingNumber && (
                <p className="bg-muted/60 rounded-lg p-3 text-sm">
                  {vo.carrier} · <span className="font-mono">{vo.trackingNumber}</span>
                </p>
              )}
              <OrderTimeline status={vo.status} events={vo.events} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ship to</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground space-y-0.5 text-sm">
              <p className="text-foreground font-medium">{address.fullName}</p>
              <p>{address.line1}</p>
              {address.line2 && <p>{address.line2}</p>}
              <p>
                {address.city}, {address.state}
              </p>
              <p>{address.phone}</p>
              {vo.order.notes && (
                <p className="text-foreground bg-muted/60 mt-3 rounded-md p-2">
                  <span className="font-medium">Note:</span> {vo.order.notes}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Earnings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Products</span>
                <span className="tabular-nums">{formatNaira(vo.subtotalKobo)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery fee</span>
                <span className="tabular-nums">{formatNaira(vo.shippingKobo)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Commission ({bpsToPercent(vo.commissionBps)}%)</span>
                <span className="text-destructive tabular-nums">−{formatNaira(vo.commissionKobo)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>You receive</span>
                <span className="tabular-nums">{formatNaira(vo.vendorNetKobo)}</span>
              </div>
              <p className="text-muted-foreground pt-1 text-xs">
                {vo.status === "DELIVERED"
                  ? "Funds are released to your balance after the hold period."
                  : vo.status === "CANCELLED"
                    ? "Earnings for this order were reversed."
                    : "Funds are held until the order is delivered."}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
