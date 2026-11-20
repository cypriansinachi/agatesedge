"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/errors";
import { resolveAccountAction } from "@/server/actions/vendor";

/**
 * Bank + NUBAN inputs with a live "Verify account" lookup through
 * Flutterwave's account-resolve API (or the simulator in test mode).
 */
export function BankFields({
  banks,
  defaults,
}: {
  banks: Array<{ code: string; name: string }>;
  defaults?: { bankCode?: string; accountNumber?: string; accountName?: string };
}) {
  const [bankCode, setBankCode] = useState(defaults?.bankCode ?? "");
  const [accountNumber, setAccountNumber] = useState(defaults?.accountNumber ?? "");
  const [verifiedKey, setVerifiedKey] = useState("");
  const [state, lookup] = useActionState<ActionResult<{ accountName: string }>, FormData>(resolveAccountAction, { ok: true });
  const [pending, startTransition] = useTransition();

  const key = `${bankCode}:${accountNumber}`;
  const defaultKey = defaults?.accountName ? `${defaults.bankCode}:${defaults.accountNumber}` : null;
  const accountName =
    verifiedKey === key && state.ok && state.data?.accountName
      ? state.data.accountName
      : key === defaultKey
        ? defaults?.accountName
        : undefined;
  const error = verifiedKey === key && !state.ok ? state.error : undefined;

  const verify = () => {
    const fd = new FormData();
    fd.set("bankCode", bankCode);
    fd.set("accountNumber", accountNumber);
    setVerifiedKey(key);
    startTransition(() => lookup(fd));
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField name="bankCode" label="Bank" required>
        <NativeSelect id="bankCode" name="bankCode" value={bankCode} onChange={(e) => setBankCode(e.target.value)} required>
          <option value="" disabled>
            Select your bank
          </option>
          {banks.map((b) => (
            <option key={b.code} value={b.code}>
              {b.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField name="accountNumber" label="Account number (NUBAN)" required>
        <div className="flex gap-2">
          <Input
            id="accountNumber"
            name="accountNumber"
            inputMode="numeric"
            maxLength={10}
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
            required
          />
          <Button type="button" variant="outline" onClick={verify} disabled={pending || accountNumber.length !== 10 || !bankCode}>
            {pending ? <Loader2 className="animate-spin" /> : "Verify"}
          </Button>
        </div>
      </FormField>
      <div className="sm:col-span-2">
        {accountName ? (
          <p className="flex items-center gap-2 rounded-md bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="size-4" /> Account name: <span className="font-semibold">{accountName}</span>
          </p>
        ) : error ? (
          <p className="text-destructive text-sm">{error}</p>
        ) : (
          <p className="text-muted-foreground text-xs">
            We verify the account name with your bank before saving. Payouts are only sent to this account.
          </p>
        )}
      </div>
    </div>
  );
}
