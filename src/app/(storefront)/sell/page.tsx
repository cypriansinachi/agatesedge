import { CheckCircle2, Clock, ShieldAlert, XCircle } from "lucide-react";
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
import { formatDate, pluralize } from "@/lib/format";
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
      <section className="grid grid-cols-1 gap-10 border-b pb-10 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Sell on Agatesedge</h1>
          <p className="text-muted-foreground max-w-lg text-lg">
            Reach buyers of electrical, networking and electronic products across Nigeria. You list and ship your stock; we take
            the payment and pay you once the buyer has received their order.
          </p>
          <p className="text-muted-foreground max-w-lg">
            Electricians, installers and technicians use the same store to offer services: customers near you send job requests, you
            reply with a quote, and they pay you directly when the work is done.
          </p>
        </div>
        <ol className="space-y-5">
          {[
            {
              title: "Apply for a store",
              body: "Tell us about your business and add the bank account you want to be paid into. An administrator reviews every application.",
            },
            {
              title: "List products or services",
              body: "Add products with photos, prices and stock levels, or the installation and repair work you offer and the states you cover.",
            },
            {
              title: "Ship orders and get paid",
              body: "Orders appear in your dashboard with the delivery address. After delivery, your earnings become available to withdraw.",
            },
          ].map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="text-muted-foreground grid size-8 shrink-0 place-items-center rounded-full border text-sm font-medium tabular-nums">
                {i + 1}
              </span>
              <div className="space-y-0.5 pt-1">
                <p className="font-medium">{step.title}</p>
                <p className="text-muted-foreground text-sm">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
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
          {pluralize(settings.holdDays, "day")} after delivery.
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
          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
