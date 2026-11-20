import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/rbac";
import { updateProfileAction } from "@/server/actions/shop";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Your personal details." />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Profile />
      </Suspense>
    </div>
  );
}

async function Profile() {
  const user = await requireUser("/account/profile");
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Personal details</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={updateProfileAction} className="space-y-4">
            <FormField name="name" label="Full name">
              <Input id="name" name="name" defaultValue={user.name} required />
            </FormField>
            <FormField name="email" label="Email">
              <Input id="email" value={user.email} disabled />
            </FormField>
            <SubmitButton>Save changes</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account type</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <Badge variant="secondary" className="capitalize">
            {user.role}
          </Badge>
          {user.role === "customer" && (
            <>
              <p className="text-muted-foreground">Want to sell electronics on Agatesedge? Apply to open a store.</p>
              <Button asChild variant="outline">
                <Link href="/sell">Become a vendor</Link>
              </Button>
            </>
          )}
          {user.role === "vendor" && (
            <Button asChild variant="outline">
              <Link href="/vendor">Go to vendor dashboard</Link>
            </Button>
          )}
          {user.role === "admin" && (
            <Button asChild variant="outline">
              <Link href="/admin">Go to admin console</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
