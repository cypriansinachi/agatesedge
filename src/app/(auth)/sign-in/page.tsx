import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/auth-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { hasDemoAccounts } from "@/server/queries/demo";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Welcome back</CardTitle>
        <CardDescription>Sign in to shop, track orders or manage your store.</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<Skeleton className="h-64" />}>
          <SignInFormWithDemo />
        </Suspense>
      </CardContent>
    </Card>
  );
}

async function SignInFormWithDemo() {
  return <SignInForm showDemoAccounts={await hasDemoAccounts()} />;
}
