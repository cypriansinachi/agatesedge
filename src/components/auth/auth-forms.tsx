"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef } from "react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInAction, signUpAction } from "@/server/actions/auth";

const DEMO_ACCOUNTS = [
  { label: "Customer", email: "customer@demo.test" },
  { label: "Vendor", email: "vendor1@demo.test" },
  { label: "Admin", email: "admin@demo.test" },
];

export function SignInForm({ showDemoAccounts = false }: { showDemoAccounts?: boolean }) {
  const next = useSearchParams().get("next") ?? "";
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-6">
      <ActionForm action={signInAction} className="space-y-4" successToast={false}>
        <input type="hidden" name="next" value={next} />
        <FormField name="email" label="Email">
          <Input ref={emailRef} id="email" name="email" type="email" autoComplete="email" required />
        </FormField>
        <FormField name="password" label="Password">
          <Input ref={passwordRef} id="password" name="password" type="password" autoComplete="current-password" required />
        </FormField>
        <SubmitButton className="h-10 w-full" pendingText="Signing in…">
          Sign in
        </SubmitButton>
      </ActionForm>
      {showDemoAccounts && (
        <div className="rounded-lg border border-dashed p-3">
          <p className="text-muted-foreground mb-2 text-xs">Demo accounts (password: Password123!)</p>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <Button
                key={a.email}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (emailRef.current) emailRef.current.value = a.email;
                  if (passwordRef.current) passwordRef.current.value = "Password123!";
                }}
              >
                {a.label}
              </Button>
            ))}
          </div>
        </div>
      )}
      <p className="text-muted-foreground text-center text-sm">
        New to Agatesedge?{" "}
        <Link href={next ? `/sign-up?next=${encodeURIComponent(next)}` : "/sign-up"} className="text-primary font-medium hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignUpForm() {
  const next = useSearchParams().get("next") ?? "";
  return (
    <div className="space-y-6">
      <ActionForm action={signUpAction} className="space-y-4" successToast={false}>
        <input type="hidden" name="next" value={next} />
        <FormField name="name" label="Full name">
          <Input id="name" name="name" autoComplete="name" required />
        </FormField>
        <FormField name="email" label="Email">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </FormField>
        <FormField name="password" label="Password" hint="At least 8 characters">
          <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        </FormField>
        <FormField name="confirmPassword" label="Confirm password">
          <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
        </FormField>
        <SubmitButton className="h-10 w-full" pendingText="Creating account…">
          Create account
        </SubmitButton>
      </ActionForm>
      <p className="text-muted-foreground text-center text-sm">
        Already have an account?{" "}
        <Link href={next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in"} className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
