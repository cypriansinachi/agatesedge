import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";
import { retryPaymentAction } from "@/server/actions/shop";

export const metadata: Metadata = { title: "Payment status" };

export default function CheckoutResultPage(props: PageProps<"/checkout/result">) {
  return (
    <div className="container-page flex justify-center py-12">
      <Suspense fallback={<Skeleton className="h-72 w-full max-w-lg" />}>
        <Result {...props} />
      </Suspense>
    </div>
  );
}

async function Result({ searchParams }: PageProps<"/checkout/result">) {
  const user = await requireUser("/account/orders");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "error";
  const orderId = typeof sp.order === "string" ? sp.order : undefined;
  const message = typeof sp.message === "string" ? sp.message : undefined;

  const order = orderId
    ? await db.order.findFirst({ where: { id: orderId, userId: user.id }, select: { id: true, orderNumber: true, totalKobo: true, status: true } })
    : null;

  // The database is the source of truth (e.g. the webhook may have confirmed it already).
  const paid = order && (order.status === "PAID" || order.status === "COMPLETED");
  const view = paid ? "paid" : status;

  const content = {
    paid: {
      icon: <CheckCircle2 className="size-10 text-emerald-600 dark:text-emerald-400" />,
      title: "Payment successful!",
      body: `Thank you! Order ${order?.orderNumber ?? ""} is confirmed. Each seller will ship your items and you can track every shipment from your orders page.`,
    },
    failed: {
      icon: <XCircle className="text-destructive size-10" />,
      title: "Payment failed",
      body: "Your payment was not completed. No money was taken. You can try again.",
    },
    cancelled: {
      icon: <XCircle className="text-muted-foreground size-10" />,
      title: "Payment cancelled",
      body: "You cancelled the payment. Your order is saved and you can pay whenever you're ready.",
    },
    pending: {
      icon: <Clock className="size-10 text-amber-500" />,
      title: "Confirming your payment…",
      body: "We're waiting for confirmation from the payment provider. This usually takes a few seconds.",
    },
    error: {
      icon: <XCircle className="text-destructive size-10" />,
      title: "Something went wrong",
      body: "We couldn't find that payment. If you were charged, contact support with your order number.",
    },
  }[view as "paid" | "failed" | "cancelled" | "pending" | "error"] ?? {
    icon: <XCircle className="text-destructive size-10" />,
    title: "Something went wrong",
    body: "Please check your orders page.",
  };

  const canRetry = order && (order.status === "PENDING_PAYMENT" || order.status === "PAYMENT_FAILED");

  return (
    <Card className="w-full max-w-lg">
      <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
        {content.icon}
        <h1 className="text-2xl font-semibold">{content.title}</h1>
        <p className="text-muted-foreground max-w-sm">{content.body}</p>
        {message && <p className="text-sm text-amber-700 dark:text-amber-400">{message}</p>}
        {order && <p className="text-sm">Order total: <span className="font-semibold">{formatNaira(order.totalKobo)}</span></p>}
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          {canRetry && (
            <ActionForm action={retryPaymentAction} successToast={false}>
              <input type="hidden" name="orderId" value={order.id} />
              <SubmitButton pendingText="Redirecting…">Try payment again</SubmitButton>
            </ActionForm>
          )}
          {view === "pending" && orderId && (
            <Button variant="outline" asChild>
              <Link href={`/checkout/result?order=${orderId}&status=pending`}>Check again</Link>
            </Button>
          )}
          {order && (
            <Button variant={paid ? "default" : "outline"} asChild>
              <Link href={`/account/orders/${order.id}`}>View order</Link>
            </Button>
          )}
          <Button variant="ghost" asChild>
            <Link href="/products">Continue shopping</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
