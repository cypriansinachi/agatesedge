import { AlertTriangle, CheckCircle2, CreditCard, PackageCheck, RefreshCw, RotateCcw, Truck, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, DetailList, StatRow, TableCard } from "@/components/admin/admin-ui";
import { DashboardPageSkeleton } from "@/components/dashboard/dashboard-shell";
import { ActionButton, ReasonDialogButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader, SectionCard, StatusBadge } from "@/components/shared/misc";
import { ProductImage } from "@/components/shared/product-image";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { LedgerEntryType } from "@/generated/prisma/enums";
import { formatDate, formatDateTime, titleCase } from "@/lib/format";
import { bpsToPercent, formatNaira } from "@/lib/money";
import { requireAdmin } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import {
  adminCancelVendorOrderAction,
  adminMarkDeliveredAction,
  markRefundedAction,
  reverifyPaymentAction,
} from "@/server/actions/admin";
import { canTransition, ORDER_STATUS_LABEL, VENDOR_ORDER_STATUS_LABEL } from "@/server/domain/order-state";
import { getOrderForAdmin } from "@/server/services/order.service";

export const metadata: Metadata = { title: "Order" };

type AdminOrder = NonNullable<Awaited<ReturnType<typeof getOrderForAdmin>>>;
type Shipment = AdminOrder["vendorOrders"][number];

const LEDGER_LABEL: Record<LedgerEntryType, string> = {
  SALE_CREDIT: "Sale credit",
  COMMISSION: "Commission",
  REVERSAL: "Reversal",
  PAYOUT_DEBIT: "Payout",
  PAYOUT_REVERSAL: "Payout reversal",
  ADJUSTMENT: "Adjustment",
};

function parseAddress(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const a = value as Record<string, unknown>;
  const s = (k: string) => (typeof a[k] === "string" && a[k] ? (a[k] as string) : undefined);
  return {
    fullName: s("fullName"),
    phone: s("phone"),
    line1: s("line1"),
    line2: s("line2"),
    city: s("city"),
    state: s("state"),
    postalCode: s("postalCode"),
    country: s("country"),
  };
}

export default function AdminOrderPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<DashboardPageSkeleton />}>
      <OrderContent {...props} />
    </Suspense>
  );
}

async function OrderContent({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const order = await getOrderForAdmin(id);
  if (!order) notFound();

  const address = parseAddress(order.shippingAddress);
  const refundsDue = order.vendorOrders.filter((v) => v.refundRequired);
  const refundKobo = refundsDue.reduce((sum, v) => sum + v.subtotalKobo + v.shippingKobo, 0);
  const commissionKobo = order.vendorOrders
    .filter((v) => v.status !== "CANCELLED")
    .reduce((sum, v) => sum + v.commissionKobo, 0);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href="/admin/orders">All orders</BackLink>
        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-3">
              Order <span className="font-mono">{order.orderNumber}</span>
              <StatusBadge status={order.status} label={ORDER_STATUS_LABEL[order.status]} />
            </span>
          }
          description={
            <>
              Placed {formatDateTime(order.createdAt)}
              {order.paidAt && <> · Paid {formatDateTime(order.paidAt)}</>} · {order.vendorOrders.length} shipment
              {order.vendorOrders.length === 1 ? "" : "s"}
            </>
          }
        />
      </div>

      {refundsDue.length > 0 && (
        <Alert variant="destructive">
          <RotateCcw />
          <AlertTitle>
            Refund required: <span className="tabular-nums">{formatNaira(refundKobo)}</span>
          </AlertTitle>
          <AlertDescription>
            {refundsDue.length === 1 ? "A shipment was" : `${refundsDue.length} shipments were`} cancelled after payment. Refund
            the customer from the Flutterwave dashboard, then mark the refund as processed on the shipment below.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        <SectionCard title="Customer">
          <DetailList
            className="sm:grid-cols-1"
            items={[
              {
                label: "Name",
                value: (
                  <Link href={`/admin/users?q=${encodeURIComponent(order.user.email)}`} className="hover:underline">
                    {order.user.name}
                  </Link>
                ),
              },
              { label: "Account email", value: order.user.email },
              { label: "Contact", value: `${order.contactEmail} · ${order.contactPhone}` },
              { label: "Order notes", value: order.notes, hidden: !order.notes },
            ]}
          />
        </SectionCard>
        <SectionCard title="Shipping address">
          {address ? (
            <address className="space-y-0.5 text-sm not-italic">
              <p className="font-medium">{address.fullName}</p>
              <p>{address.line1}</p>
              {address.line2 && <p>{address.line2}</p>}
              <p>
                {[address.city, address.state, address.postalCode].filter(Boolean).join(", ")}
              </p>
              <p>{address.country}</p>
              {address.phone && <p className="text-muted-foreground pt-1">{address.phone}</p>}
            </address>
          ) : (
            <p className="text-muted-foreground text-sm">No address recorded.</p>
          )}
        </SectionCard>
        <SectionCard title="Totals" className="md:col-span-2 xl:col-span-1">
          <div className="space-y-2">
            <StatRow label="Items subtotal" value={formatNaira(order.subtotalKobo)} />
            <StatRow label="Shipping" value={formatNaira(order.shippingKobo)} />
            <StatRow label="Customer paid" value={formatNaira(order.totalKobo)} emphasis />
            <StatRow label="Platform commission" value={formatNaira(commissionKobo)} className="pt-2" />
            {refundKobo > 0 && <StatRow label="Refund due" value={formatNaira(refundKobo)} tone="negative" />}
          </div>
        </SectionCard>
      </div>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <CreditCard className="text-muted-foreground size-4" /> Payments
        </h2>
        {order.payments.length ? (
          <TableCard>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Verified</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-mono text-xs">{p.txRef}</p>
                      {p.providerTxId && <p className="text-muted-foreground text-xs">Provider ID {p.providerTxId}</p>}
                    </TableCell>
                    <TableCell className="capitalize">{p.provider}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNaira(p.amountKobo)}</TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatDateTime(p.createdAt)}</TableCell>
                    <TableCell className="text-muted-foreground">{p.verifiedAt ? formatDateTime(p.verifiedAt) : "—"}</TableCell>
                    <TableCell className="text-right">
                      {p.status !== "SUCCESSFUL" && (
                        <ActionButton
                          action={reverifyPaymentAction}
                          fields={{ paymentId: p.id }}
                          variant="outline"
                          size="sm"
                          pendingText="Checking…"
                        >
                          <RefreshCw /> Re-verify
                        </ActionButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
        ) : (
          <EmptyState icon={<CreditCard />} title="No payment attempts" description="The customer has not started checkout payment." />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Truck className="text-muted-foreground size-4" /> Shipments
        </h2>
        {order.vendorOrders.map((vo) => (
          <ShipmentCard key={vo.id} shipment={vo} />
        ))}
      </section>
    </div>
  );
}

function ShipmentCard({ shipment: vo }: { shipment: Shipment }) {
  const canCancel = canTransition(vo.status, "CANCELLED");
  const isPaid = vo.status !== "AWAITING_PAYMENT";

  return (
    <Card className={cn(vo.refundRequired && "ring-rose-300")}>
      <div className="flex flex-col gap-3 px-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/vendors/${vo.vendor.id}`} className="font-semibold hover:underline">
              {vo.vendor.storeName}
            </Link>
            <StatusBadge status={vo.status} label={VENDOR_ORDER_STATUS_LABEL[vo.status]} />
            {vo.refundRequired && (
              <Badge variant="secondary" className="bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300">
                Refund required
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-xs">
            Shipment <span className="font-mono">{vo.id}</span>
            {vo.carrier && (
              <>
                {" "}
                · {vo.carrier} <span className="font-mono">{vo.trackingNumber}</span>
              </>
            )}
          </p>
          {vo.cancelReason && (
            <p className="text-sm">
              <span className="text-muted-foreground">Cancellation reason:</span> {vo.cancelReason}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {vo.status === "SHIPPED" && (
            <ActionButton
              action={adminMarkDeliveredAction}
              fields={{ vendorOrderId: vo.id }}
              size="sm"
              confirm={{
                title: "Mark as delivered?",
                description: "Use this when the customer confirmed delivery outside the app. The vendor's hold period starts now.",
                confirmLabel: "Mark delivered",
              }}
            >
              <PackageCheck /> Mark delivered
            </ActionButton>
          )}
          {vo.refundRequired && (
            <ActionButton
              action={markRefundedAction}
              fields={{ vendorOrderId: vo.id }}
              size="sm"
              confirm={{
                title: "Mark refund as processed?",
                description: `Confirm you have refunded ${formatNaira(vo.subtotalKobo + vo.shippingKobo)} to the customer in Flutterwave.`,
                confirmLabel: "Refund processed",
              }}
            >
              <CheckCircle2 /> Mark refund processed
            </ActionButton>
          )}
          {canCancel && (
            <ReasonDialogButton
              action={adminCancelVendorOrderAction}
              fields={{ vendorOrderId: vo.id }}
              variant="destructive"
              size="sm"
              title={`Cancel ${vo.vendor.storeName} shipment`}
              description={
                isPaid
                  ? "Stock is returned, the vendor's earnings are reversed and the shipment is flagged for a customer refund."
                  : "The order has not been paid, so no refund is needed."
              }
              confirmLabel="Cancel shipment"
              placeholder="e.g. Item out of stock and the seller cannot fulfil it"
            >
              <XCircle /> Cancel shipment
            </ReasonDialogButton>
          )}
        </div>
      </div>

      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-lg border lg:col-span-2">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="pl-3">Item</TableHead>
                  <TableHead className="text-right">Unit price</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="pr-3 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vo.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="pl-3">
                      <div className="flex items-center gap-3">
                        <ProductImage src={item.productImage} alt={item.productName} sizes="36px" className="size-9 shrink-0 rounded-md" />
                        {item.productId ? (
                          <Link href={`/admin/products/${item.productId}`} className="max-w-60 truncate hover:underline">
                            {item.productName}
                          </Link>
                        ) : (
                          <span className="max-w-60 truncate">{item.productName}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNaira(item.unitPriceKobo)}</TableCell>
                    <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                    <TableCell className="pr-3 text-right tabular-nums">{formatNaira(item.lineTotalKobo)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-2">
            <StatRow label="Subtotal" value={formatNaira(vo.subtotalKobo)} />
            <StatRow label="Shipping" value={formatNaira(vo.shippingKobo)} />
            <StatRow
              label={`Commission (${bpsToPercent(vo.commissionBps)}%)`}
              value={`−${formatNaira(vo.commissionKobo)}`}
              tone="negative"
            />
            <StatRow label="Vendor net" value={formatNaira(vo.vendorNetKobo)} emphasis />
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Timeline</h3>
            {vo.events.length ? (
              <ol className="relative space-y-4 border-l pl-5">
                {vo.events.map((e) => (
                  <li key={e.id} className="relative">
                    <span className="bg-background ring-primary/40 absolute top-1 -left-[25px] size-2.5 rounded-full ring-2" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={e.status} label={VENDOR_ORDER_STATUS_LABEL[e.status]} />
                      <span className="text-muted-foreground text-xs">{formatDateTime(e.createdAt)}</span>
                    </div>
                    {e.note && <p className="mt-1 text-sm">{e.note}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground text-sm">No events recorded.</p>
            )}
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Vendor ledger entries</h3>
            {vo.ledgerEntries.length ? (
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="pl-3">Entry</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="pr-3">Available</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vo.ledgerEntries.map((le) => (
                      <TableRow key={le.id}>
                        <TableCell className="pl-3">
                          <p className="font-medium">{LEDGER_LABEL[le.type] ?? titleCase(le.type)}</p>
                          <p className="text-muted-foreground max-w-48 truncate text-xs" title={le.description}>
                            {le.description}
                          </p>
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium tabular-nums",
                            le.amountKobo < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400",
                          )}
                        >
                          {le.amountKobo < 0 ? "−" : "+"}
                          {formatNaira(Math.abs(le.amountKobo))}
                        </TableCell>
                        <TableCell
                          className="text-muted-foreground pr-3 text-xs"
                          title={le.availableAt === null ? "Held until the shipment is delivered and the hold period ends" : undefined}
                        >
                          {le.availableAt === null ? "On hold" : `From ${formatDate(le.availableAt)}`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-muted-foreground flex items-center gap-2 text-sm">
                <AlertTriangle className="size-4" />
                {isPaid ? "No ledger entries for this shipment." : "Earnings are recorded once the order is paid."}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
