import { ArrowLeft, Star, Store } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionButton, FormDialogButton } from "@/components/shared/action-button";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { StatusBadge } from "@/components/shared/misc";
import { OrderTimeline } from "@/components/shared/order-timeline";
import { ProductImage } from "@/components/shared/product-image";
import { ReviewFormFields } from "@/components/storefront/review-form-fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";
import { cancelUnpaidOrderAction, confirmDeliveryAction, retryPaymentAction, submitReviewAction } from "@/server/actions/shop";
import { ORDER_STATUS_LABEL, VENDOR_ORDER_STATUS_LABEL } from "@/server/domain/order-state";
import { getCustomerOrder } from "@/server/services/order.service";

export default function OrderDetailPage(props: PageProps<"/account/orders/[id]">) {
  return (
    <Suspense fallback={<div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96" /></div>}>
      <OrderDetail {...props} />
    </Suspense>
  );
}

interface ShippingAddress {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  city?: string;
  state?: string;
}

async function OrderDetail({ params }: PageProps<"/account/orders/[id]">) {
  const user = await requireUser("/account/orders");
  const { id } = await params;
  const order = await getCustomerOrder(user.id, id);
  if (!order) notFound();
  const address = order.shippingAddress as ShippingAddress;
  const unpaid = order.status === "PENDING_PAYMENT" || order.status === "PAYMENT_FAILED";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/account/orders" className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm">
          <ArrowLeft className="size-4" /> All orders
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Order {order.orderNumber}</h1>
          <StatusBadge status={order.status} label={ORDER_STATUS_LABEL[order.status]} />
        </div>
        <p className="text-muted-foreground text-sm">Placed {formatDateTime(order.createdAt)}</p>
      </div>

      {unpaid && (
        <Alert>
          <AlertTitle>{order.status === "PAYMENT_FAILED" ? "Your last payment attempt failed" : "Awaiting payment"}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2 pt-1">
            <span>Complete payment to send this order to the sellers.</span>
            <ActionForm action={retryPaymentAction} successToast={false}>
              <input type="hidden" name="orderId" value={order.id} />
              <SubmitButton size="sm" pendingText="Redirecting…">Pay {formatNaira(order.totalKobo)}</SubmitButton>
            </ActionForm>
            <ActionButton
              action={cancelUnpaidOrderAction}
              fields={{ orderId: order.id }}
              variant="ghost"
              size="sm"
              confirm={{ title: "Cancel this order?", description: "The order will be cancelled. You can place a new one at any time.", confirmLabel: "Cancel order" }}
            >
              Cancel order
            </ActionButton>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          {order.vendorOrders.map((vo, idx) => (
            <Card key={vo.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Store className="size-4" /> Shipment {idx + 1} ·{" "}
                  <Link href={`/stores/${vo.vendor.slug}`} className="hover:underline">
                    {vo.vendor.storeName}
                  </Link>
                </CardTitle>
                <StatusBadge status={vo.status} label={VENDOR_ORDER_STATUS_LABEL[vo.status]} />
              </CardHeader>
              <CardContent className="space-y-5">
                <ul className="space-y-3">
                  {vo.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3">
                      <ProductImage src={item.productImage} alt={item.productName} className="size-14 shrink-0" sizes="56px" />
                      <div className="min-w-0 flex-1">
                        {item.product ? (
                          <Link href={`/products/${item.product.slug}`} className="line-clamp-1 text-sm font-medium hover:underline">
                            {item.productName}
                          </Link>
                        ) : (
                          <p className="line-clamp-1 text-sm font-medium">{item.productName}</p>
                        )}
                        <p className="text-muted-foreground text-xs">
                          {item.quantity} × {formatNaira(item.unitPriceKobo)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-sm tabular-nums">{formatNaira(item.lineTotalKobo)}</span>
                        {vo.status === "DELIVERED" && item.product && !item.review && (
                          <FormDialogButton
                            action={submitReviewAction}
                            title={`Review ${item.productName}`}
                            trigger={
                              <>
                                <Star /> Write a review
                              </>
                            }
                            variant="outline"
                            size="xs"
                            submitLabel="Submit review"
                          >
                            <ReviewFormFields orderItemId={item.id} />
                          </FormDialogButton>
                        )}
                        {item.review && <span className="text-xs text-emerald-700 dark:text-emerald-400">Reviewed {item.review.rating}★</span>}
                      </div>
                    </li>
                  ))}
                </ul>
                {vo.trackingNumber && (
                  <p className="bg-muted/60 rounded-lg p-3 text-sm">
                    Carrier: <span className="font-medium">{vo.carrier}</span> · Tracking no.{" "}
                    <span className="font-mono font-medium">{vo.trackingNumber}</span>
                  </p>
                )}
                {vo.cancelReason && (
                  <p className="text-destructive text-sm">
                    Cancelled: {vo.cancelReason}
                    {vo.refundRequired ? ". A refund is being processed." : ""}
                  </p>
                )}
                <OrderTimeline status={vo.status} events={vo.events} />
                {vo.status === "SHIPPED" && (
                  <ActionButton
                    action={confirmDeliveryAction}
                    fields={{ vendorOrderId: vo.id }}
                    confirm={{
                      title: "Confirm you received this shipment?",
                      description: "Only confirm once you have the items. This releases payment to the seller after the hold period.",
                      confirmLabel: "Yes, I received it",
                    }}
                  >
                    I&apos;ve received this shipment
                  </ActionButton>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{formatNaira(order.subtotalKobo)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span className="tabular-nums">{formatNaira(order.shippingKobo)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatNaira(order.totalKobo)}</span>
              </div>
              {order.paidAt && <p className="text-muted-foreground pt-1 text-xs">Paid {formatDateTime(order.paidAt)}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Delivery address</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground space-y-0.5 text-sm">
              <p className="text-foreground font-medium">{address.fullName}</p>
              <p>{address.line1}</p>
              {address.line2 && <p>{address.line2}</p>}
              <p>
                {address.city}, {address.state}
              </p>
              <p>{address.phone}</p>
            </CardContent>
          </Card>
          {order.payments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {order.payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground truncate font-mono text-xs">{p.txRef}</span>
                    <StatusBadge status={p.status} />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
