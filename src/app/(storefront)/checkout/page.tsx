import { Lock, MapPin, Plus, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FormDialogButton } from "@/components/shared/action-button";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { ProductImage } from "@/components/shared/product-image";
import { AddressFields } from "@/components/storefront/address-fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { paymentsSimulated } from "@/lib/env";
import { formatNaira } from "@/lib/money";
import { requireUser } from "@/lib/rbac";
import { placeOrderAction, saveAddressAction } from "@/server/actions/shop";
import { listAddresses } from "@/server/services/address.service";
import { getCheckoutQuote } from "@/server/services/order.service";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Checkout</h1>
      <Suspense
        fallback={
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_400px]">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        }
      >
        <CheckoutContent />
      </Suspense>
    </div>
  );
}

async function CheckoutContent() {
  const user = await requireUser("/checkout");
  const [{ cart, quote, vendorNames }, addresses] = await Promise.all([getCheckoutQuote(user.id), listAddresses(user.id)]);
  if (cart.items.length === 0 || cart.issues.length > 0) redirect("/cart");
  const simulated = paymentsSimulated();

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_400px]">
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <MapPin className="size-5" /> Delivery address
            </CardTitle>
            <FormDialogButton
              action={saveAddressAction}
              title="Add a delivery address"
              trigger={
                <>
                  <Plus /> Add address
                </>
              }
              variant="outline"
              size="sm"
              submitLabel="Save address"
            >
              <AddressFields defaults={{ fullName: user.name }} />
            </FormDialogButton>
          </CardHeader>
          <CardContent>
            {addresses.length === 0 ? (
              <p className="text-muted-foreground text-sm">Add a delivery address to continue.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup">
                {addresses.map((a) => (
                  <Label
                    key={a.id}
                    className="has-[:checked]:border-primary has-[:checked]:bg-primary/5 flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal"
                  >
                    <input type="radio" name="addressId" value={a.id} form="checkout-form" defaultChecked={a.isDefault} required className="accent-primary mt-1" />
                    <span className="space-y-0.5 text-sm">
                      <span className="block font-medium">{a.fullName}</span>
                      <span className="text-muted-foreground block">
                        {a.line1}
                        {a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state}
                      </span>
                      <span className="text-muted-foreground block">{a.phone}</span>
                    </span>
                  </Label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Shipments</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {quote.groups.map((g, idx) => (
              <div key={g.vendorId} className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <Store className="size-4" /> Shipment {idx + 1} · {vendorNames[g.vendorId]}
                  </span>
                  <span className="text-muted-foreground">Delivery {g.shippingKobo === 0 ? "free" : formatNaira(g.shippingKobo)}</span>
                </div>
                <ul className="space-y-2">
                  {g.items.map((i) => (
                    <li key={i.productId} className="flex items-center gap-3 text-sm">
                      <ProductImage src={i.image} alt={i.name} className="size-12 shrink-0" sizes="48px" />
                      <span className="line-clamp-1 flex-1">
                        {i.name} <span className="text-muted-foreground">× {i.quantity}</span>
                      </span>
                      <span className="tabular-nums">{formatNaira(i.lineTotalKobo)}</span>
                    </li>
                  ))}
                </ul>
                {idx < quote.groups.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle>Payment</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm id="checkout-form" action={placeOrderAction} successToast={false} className="space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{formatNaira(quote.subtotalKobo)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span className="tabular-nums">{quote.shippingKobo === 0 ? "Free" : formatNaira(quote.shippingKobo)}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatNaira(quote.totalKobo)}</span>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="notes">Order notes (optional)</Label>
              <Textarea id="notes" name="notes" rows={2} placeholder="Delivery instructions, preferred time…" />
            </div>
            {simulated && (
              <Alert>
                <AlertTitle>Test mode</AlertTitle>
                <AlertDescription>Payments are simulated. No real money will be charged.</AlertDescription>
              </Alert>
            )}
            <SubmitButton size="lg" className="h-11 w-full" disabled={addresses.length === 0} pendingText="Redirecting to payment…">
              <Lock /> Pay {formatNaira(quote.totalKobo)}
            </SubmitButton>
            <p className="text-muted-foreground text-center text-xs">
              You&apos;ll be redirected to Flutterwave to pay securely by card, bank transfer or USSD.
            </p>
            <p className="text-center text-xs">
              <Link href="/cart" className="text-muted-foreground hover:underline">
                ← Back to cart
              </Link>
            </p>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
