import { CreditCard, FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { paymentsSimulated } from "@/lib/env";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";

export const metadata: Metadata = { title: "Test payment" };

/**
 * Offline stand-in for Flutterwave's hosted checkout (only when PAYMENTS_SIMULATED=true).
 * It redirects to the same callback URL Flutterwave would use, so the rest of
 * the flow (verification, fulfilment, ledger) is exercised end-to-end.
 */
export default function SimulatedCheckoutPage(props: PageProps<"/checkout/simulate">) {
  return (
    <div className="container-page flex justify-center py-12">
      <Suspense fallback={<Skeleton className="h-80 w-full max-w-md" />}>
        <SimulatedCheckout {...props} />
      </Suspense>
    </div>
  );
}

async function SimulatedCheckout({ searchParams }: PageProps<"/checkout/simulate">) {
  if (!paymentsSimulated()) notFound();
  const user = await requireUser("/account/orders");
  const sp = await searchParams;
  const txRef = typeof sp.tx_ref === "string" ? sp.tx_ref : "";
  const payment = await db.payment.findUnique({
    where: { txRef },
    include: { order: { select: { orderNumber: true, userId: true } } },
  });
  if (!payment || payment.order.userId !== user.id) notFound();

  const callback = (status: string, id?: string) => {
    const qs = new URLSearchParams({ status, tx_ref: txRef });
    if (id) qs.set("transaction_id", id);
    return `/api/payments/flutterwave/callback?${qs.toString()}`;
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 mx-auto mb-2 flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
          <FlaskConical className="size-3.5" /> Simulated payment gateway
        </div>
        <CardTitle className="text-xl">Pay {formatNaira(payment.amountKobo)}</CardTitle>
        <CardDescription>
          Order {payment.order.orderNumber} · Ref {payment.txRef}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="text-muted-foreground rounded-lg border border-dashed p-3 text-sm">
          This screen replaces Flutterwave&apos;s hosted checkout while <code>PAYMENTS_SIMULATED=true</code>. Choose an outcome to continue.
        </div>
        <Button size="lg" className="h-11 w-full" asChild>
          <a href={callback("successful", `sim_ok_${txRef}`)}>
            <CreditCard /> Pay now (successful)
          </a>
        </Button>
        <Button size="lg" variant="outline" className="h-11 w-full" asChild>
          <a href={callback("failed", `sim_fail_${txRef}`)}>
            Simulate failed payment
          </a>
        </Button>
        <Button variant="ghost" className="w-full" asChild>
          <a href={callback("cancelled")}>
            Cancel and return to store
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
