import { BarChart3, CheckCircle2, Clock, Package, ShieldAlert, Wallet, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { BankFields } from "@/components/vendor/bank-fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";
import { bpsToPercent } from "@/lib/money";
import { getCurrentUser, getVendorProfileByUserId } from "@/lib/rbac";
import { NIGERIAN_STATES } from "@/lib/validators/common";
import { applyAsVendorAction } from "@/server/actions/vendor";
import { getCachedBanks } from "@/server/queries/cached";
import { getSettings } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Sell on Agatesedge" };

export default function SellPage() {
  return (
    <div className="container-page space-y-10 py-10">
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Sell electronics to customers across Nigeria</h1>
          <p className="text-muted-foreground text-lg">
            Open a Agatesedge store, list your products and get paid securely. We handle payments, order routing and buyer trust.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: Package, title: "Catalog & inventory", body: "Products with specs, images and low-stock alerts." },
            { icon: BarChart3, title: "Sales analytics", body: "Revenue charts, top products and order queue." },
            { icon: Wallet, title: "Fast payouts", body: "Withdraw earnings straight to your bank account." },
            { icon: CheckCircle2, title: "Verified badge", body: "Approved stores earn customer trust." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-xl border p-4">
              <Icon className="text-primary mb-2 size-5" />
              <p className="font-medium">{title}</p>
              <p className="text-muted-foreground text-sm">{body}</p>
            </div>
          ))}
        </div>
      </section>
      <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl" />}>
        <SellContent />
      </Suspense>
    </div>
  );
}

async function SellContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <CardHeader>
          <CardTitle>Ready to start selling?</CardTitle>
          <CardDescription>Create a free account or sign in, then complete the short application.</CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center gap-2">
          <Button asChild>
            <Link href="/sign-up?next=/sell">Create account</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/sign-in?next=/sell">Sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }
  if (user.role === "admin") {
    return (
      <Alert className="mx-auto max-w-xl">
        <ShieldAlert />
        <AlertTitle>Administrators can&apos;t open stores</AlertTitle>
        <AlertDescription>Use a separate account to sell on Agatesedge.</AlertDescription>
      </Alert>
    );
  }

  const profile = await getVendorProfileByUserId(user.id);

  if (profile?.status === "APPROVED") {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <CardHeader>
          <CheckCircle2 className="mx-auto size-10 text-emerald-600 dark:text-emerald-400" />
          <CardTitle>{profile.storeName} is live</CardTitle>
          <CardDescription>Approved {profile.approvedAt ? formatDate(profile.approvedAt) : ""}. Manage your store from the vendor dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/vendor">Open vendor dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }
  if (profile?.status === "PENDING") {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <CardHeader>
          <Clock className="mx-auto size-10 text-amber-500" />
          <CardTitle>Application under review</CardTitle>
          <CardDescription>
            We received your application for <strong>{profile.storeName}</strong> on {formatDate(profile.createdAt)}. You&apos;ll get an email and
            notification once an administrator reviews it.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }
  if (profile?.status === "SUSPENDED") {
    return (
      <Alert variant="destructive" className="mx-auto max-w-xl">
        <ShieldAlert />
        <AlertTitle>Your store is suspended</AlertTitle>
        <AlertDescription>{profile.statusReason ?? "Contact support for more information."}</AlertDescription>
      </Alert>
    );
  }

  const [banks, settings] = await Promise.all([getCachedBanks(), getSettings()]);

  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <CardTitle>Vendor application</CardTitle>
        <CardDescription>
          Tell us about your business. Platform commission is {bpsToPercent(settings.commissionBps)}% per sale; earnings become withdrawable{" "}
          {settings.holdDays} day(s) after delivery.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {profile?.status === "REJECTED" && (
          <Alert variant="destructive" className="mb-6">
            <XCircle />
            <AlertTitle>Your previous application was not approved</AlertTitle>
            <AlertDescription>{profile.statusReason}. You can update the details below and apply again.</AlertDescription>
          </Alert>
        )}
        <ActionForm action={applyAsVendorAction} className="space-y-8">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-semibold">Store details</legend>
            <FormField name="storeName" label="Store name" required>
              <Input id="storeName" name="storeName" defaultValue={profile?.storeName} required minLength={3} />
            </FormField>
            <FormField name="businessRegNo" label="CAC registration no. (optional)">
              <Input id="businessRegNo" name="businessRegNo" defaultValue={profile?.businessRegNo ?? ""} placeholder="e.g. BN1234567" />
            </FormField>
            <FormField name="description" label="What do you sell?" className="sm:col-span-2">
              <Textarea id="description" name="description" rows={3} defaultValue={profile?.description ?? ""} />
            </FormField>
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-semibold">Contact & location</legend>
            <FormField name="businessEmail" label="Business email" required>
              <Input id="businessEmail" name="businessEmail" type="email" defaultValue={profile?.businessEmail ?? user.email} required />
            </FormField>
            <FormField name="phone" label="Phone number" required>
              <Input id="phone" name="phone" type="tel" defaultValue={profile?.phone} required />
            </FormField>
            <FormField name="address" label="Business address" className="sm:col-span-2" required>
              <Input id="address" name="address" defaultValue={profile?.address} required />
            </FormField>
            <FormField name="city" label="City" required>
              <Input id="city" name="city" defaultValue={profile?.city} required />
            </FormField>
            <FormField name="state" label="State" required>
              <NativeSelect id="state" name="state" defaultValue={profile?.state ?? ""} required>
                <option value="" disabled>
                  Select state
                </option>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </fieldset>
          <fieldset>
            <legend className="mb-3 font-semibold">Payout bank account</legend>
            <BankFields banks={banks} defaults={profile ? { bankCode: profile.bankCode, accountNumber: profile.accountNumber, accountName: profile.accountName } : undefined} />
          </fieldset>
          <SubmitButton size="lg" className="h-11" pendingText="Submitting…">
            Submit application
          </SubmitButton>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
