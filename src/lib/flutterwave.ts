/**
 * Payment gateway integration (Flutterwave v3).
 *
 * Endpoints used:
 *  - POST /payments                       Standard (hosted) checkout
 *  - GET  /transactions/:id/verify        Verify a transaction (source of truth)
 *  - GET  /transactions/verify_by_reference?tx_ref=
 *  - GET  /banks/NG                       Bank list for vendor onboarding
 *  - POST /accounts/resolve               Resolve a bank account name
 *  - POST /transfers                      Vendor payouts
 *
 * A "simulated" gateway with the same interface is used when
 * PAYMENTS_SIMULATED=true so the system can be demonstrated offline.
 */
import { timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { appUrl, flutterwaveConfig, paymentsSimulated } from "./env";
import { AppError } from "./errors";
import { koboToNaira, nairaToKobo } from "./money";

export interface InitializePaymentInput {
  txRef: string;
  amountKobo: number;
  customer: { email: string; name: string; phone?: string };
  redirectUrl: string;
  description: string;
  meta?: Record<string, string>;
}

export interface VerifiedTransaction {
  id: string;
  txRef: string;
  status: "successful" | "failed" | "pending";
  amountKobo: number;
  currency: string;
  raw: unknown;
}

export interface Bank {
  code: string;
  name: string;
}

export interface TransferInput {
  reference: string;
  amountKobo: number;
  bankCode: string;
  accountNumber: string;
  narration: string;
}

export interface TransferResult {
  id: string;
  status: "NEW" | "PENDING" | "SUCCESSFUL" | "FAILED";
  raw: unknown;
}

export interface PaymentGateway {
  readonly name: "flutterwave" | "simulated";
  initializePayment(input: InitializePaymentInput): Promise<{ checkoutUrl: string }>;
  verifyTransaction(transactionId: string): Promise<VerifiedTransaction>;
  verifyByReference(txRef: string): Promise<VerifiedTransaction | null>;
  listBanks(): Promise<Bank[]>;
  resolveAccount(accountNumber: string, bankCode: string): Promise<{ accountName: string }>;
  createTransfer(input: TransferInput): Promise<TransferResult>;
  fetchTransfer(transferId: string): Promise<TransferResult & { reference: string }>;
}

// ---------------------------------------------------------------------------
// Flutterwave (real) implementation
// ---------------------------------------------------------------------------

type FlwEnvelope<T> = { status: "success" | "error"; message: string; data: T };

interface FlwTransaction {
  id: number;
  tx_ref: string;
  status: string;
  amount: number;
  currency: string;
}

async function flwRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { baseUrl, secretKey } = flutterwaveConfig();
  if (!secretKey) throw new AppError("Flutterwave is not configured (FLW_SECRET_KEY missing)");

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });

  let body: FlwEnvelope<T> | null = null;
  try {
    body = (await res.json()) as FlwEnvelope<T>;
  } catch {
    // fall through
  }
  if (!res.ok || !body || body.status !== "success") {
    throw new AppError(body?.message ?? `Payment provider error (HTTP ${res.status})`, "GATEWAY_ERROR", 502);
  }
  return body.data;
}

function normaliseTxStatus(status: string): VerifiedTransaction["status"] {
  const s = status.toLowerCase();
  if (s === "successful") return "successful";
  if (s === "failed" || s === "cancelled") return "failed";
  return "pending";
}

function mapTransaction(tx: FlwTransaction): VerifiedTransaction {
  return {
    id: String(tx.id),
    txRef: tx.tx_ref,
    status: normaliseTxStatus(tx.status),
    amountKobo: nairaToKobo(tx.amount),
    currency: tx.currency,
    raw: tx,
  };
}

export const flutterwaveGateway: PaymentGateway = {
  name: "flutterwave",

  async initializePayment(input) {
    const data = await flwRequest<{ link: string }>("/payments", {
      method: "POST",
      body: JSON.stringify({
        tx_ref: input.txRef,
        amount: koboToNaira(input.amountKobo),
        currency: "NGN",
        redirect_url: input.redirectUrl,
        payment_options: "card,banktransfer,ussd",
        customer: {
          email: input.customer.email,
          name: input.customer.name,
          phonenumber: input.customer.phone,
        },
        customizations: {
          title: "Agatesedge",
          description: input.description,
          logo: `${appUrl()}/logo.png`,
        },
        meta: input.meta,
      }),
    });
    return { checkoutUrl: data.link };
  },

  async verifyTransaction(transactionId) {
    const tx = await flwRequest<FlwTransaction>(`/transactions/${encodeURIComponent(transactionId)}/verify`);
    return mapTransaction(tx);
  },

  async verifyByReference(txRef) {
    try {
      const tx = await flwRequest<FlwTransaction>(
        `/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`,
      );
      return mapTransaction(tx);
    } catch {
      return null;
    }
  },

  async listBanks() {
    const banks = await flwRequest<Array<{ code: string; name: string }>>("/banks/NG");
    return banks.map((b) => ({ code: b.code, name: b.name })).sort((a, b) => a.name.localeCompare(b.name));
  },

  async resolveAccount(accountNumber, bankCode) {
    const data = await flwRequest<{ account_name: string }>("/accounts/resolve", {
      method: "POST",
      body: JSON.stringify({ account_number: accountNumber, account_bank: bankCode }),
    });
    return { accountName: data.account_name };
  },

  async createTransfer(input) {
    const data = await flwRequest<{ id: number; status: string }>("/transfers", {
      method: "POST",
      body: JSON.stringify({
        account_bank: input.bankCode,
        account_number: input.accountNumber,
        amount: koboToNaira(input.amountKobo),
        currency: "NGN",
        debit_currency: "NGN",
        narration: input.narration,
        reference: input.reference,
      }),
    });
    return {
      id: String(data.id),
      status: (data.status?.toUpperCase() as TransferResult["status"]) ?? "NEW",
      raw: data,
    };
  },

  async fetchTransfer(transferId) {
    const data = await flwRequest<{ id: number; status: string; reference: string }>(
      `/transfers/${encodeURIComponent(transferId)}`,
    );
    return {
      id: String(data.id),
      reference: data.reference,
      status: (data.status?.toUpperCase() as TransferResult["status"]) ?? "PENDING",
      raw: data,
    };
  },
};

// ---------------------------------------------------------------------------
// Simulated implementation (offline demos & automated tests)
// ---------------------------------------------------------------------------

export const NIGERIAN_BANKS: Bank[] = [
  { code: "044", name: "Access Bank" },
  { code: "023", name: "Citibank Nigeria" },
  { code: "050", name: "Ecobank Nigeria" },
  { code: "070", name: "Fidelity Bank" },
  { code: "011", name: "First Bank of Nigeria" },
  { code: "214", name: "First City Monument Bank" },
  { code: "058", name: "Guaranty Trust Bank" },
  { code: "030", name: "Heritage Bank" },
  { code: "082", name: "Keystone Bank" },
  { code: "50211", name: "Kuda Bank" },
  { code: "50515", name: "Moniepoint MFB" },
  { code: "999992", name: "OPay" },
  { code: "076", name: "Polaris Bank" },
  { code: "221", name: "Stanbic IBTC Bank" },
  { code: "068", name: "Standard Chartered Bank" },
  { code: "232", name: "Sterling Bank" },
  { code: "032", name: "Union Bank of Nigeria" },
  { code: "033", name: "United Bank For Africa" },
  { code: "215", name: "Unity Bank" },
  { code: "035", name: "Wema Bank" },
  { code: "057", name: "Zenith Bank" },
];

/**
 * Simulated transaction ids encode the outcome and tx_ref:
 *   sim_ok_<txRef>   -> successful
 *   sim_fail_<txRef> -> failed
 * The simulator reports the amount stored on the Payment row.
 */

function parseSimulatedId(transactionId: string) {
  const match = /^sim_(ok|fail)_(.+)$/.exec(transactionId);
  if (!match) throw new AppError("Unknown simulated transaction", "GATEWAY_ERROR", 502);
  return { ok: match[1] === "ok", txRef: match[2] };
}

export const simulatedGateway: PaymentGateway = {
  name: "simulated",

  async initializePayment(input) {
    const params = new URLSearchParams({ tx_ref: input.txRef, redirect_url: input.redirectUrl });
    return { checkoutUrl: `${appUrl()}/checkout/simulate?${params.toString()}` };
  },

  async verifyTransaction(transactionId) {
    const { ok, txRef } = parseSimulatedId(transactionId);
    const payment = await db.payment.findUnique({ where: { txRef }, select: { amountKobo: true } });
    return {
      id: transactionId,
      txRef,
      status: ok ? "successful" : "failed",
      amountKobo: payment?.amountKobo ?? 0,
      currency: "NGN",
      raw: { simulated: true, transactionId },
    };
  },

  async verifyByReference() {
    return null;
  },

  async listBanks() {
    return NIGERIAN_BANKS;
  },

  async resolveAccount(accountNumber, bankCode) {
    if (!/^\d{10}$/.test(accountNumber)) throw new AppError("Account number must be 10 digits");
    const bank = NIGERIAN_BANKS.find((b) => b.code === bankCode);
    if (!bank) throw new AppError("Unknown bank");
    return { accountName: `TEST ACCOUNT ${accountNumber.slice(-4)}` };
  },

  async createTransfer(input) {
    return { id: `sim_trf_${input.reference}`, status: "SUCCESSFUL", raw: { simulated: true } };
  },

  async fetchTransfer(transferId) {
    return {
      id: transferId,
      reference: transferId.replace(/^sim_trf_/, ""),
      status: "SUCCESSFUL",
      raw: { simulated: true },
    };
  },
};

export function getGateway(): PaymentGateway {
  return paymentsSimulated() ? simulatedGateway : flutterwaveGateway;
}

/**
 * Validates the `verif-hash` header Flutterwave sends with every webhook.
 * It must equal the secret hash configured in the Flutterwave dashboard.
 */
export function isValidWebhookSignature(headerValue: string | null | undefined, secretHash?: string): boolean {
  const expected = secretHash ?? flutterwaveConfig().secretHash;
  if (!headerValue || !expected) return false;
  const a = Buffer.from(headerValue);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
