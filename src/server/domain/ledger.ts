/**
 * Vendor wallet arithmetic. A vendor's balance is the signed sum of their
 * ledger entries; an entry counts as "available" once its availableAt time
 * has passed. Entries with availableAt = null are on hold (e.g. undelivered).
 */

export interface LedgerLike {
  type: string;
  amountKobo: number;
  availableAt: Date | null;
}

export interface Balances {
  availableKobo: number;
  pendingKobo: number;
  totalKobo: number;
}

export function computeBalances(entries: LedgerLike[], now: Date = new Date()): Balances {
  let availableKobo = 0;
  let pendingKobo = 0;
  for (const e of entries) {
    if (e.availableAt && e.availableAt.getTime() <= now.getTime()) availableKobo += e.amountKobo;
    else pendingKobo += e.amountKobo;
  }
  return { availableKobo, pendingKobo, totalKobo: availableKobo + pendingKobo };
}

/** When funds from a delivered shipment become withdrawable. */
export function releaseDate(deliveredAt: Date, holdDays: number): Date {
  return new Date(deliveredAt.getTime() + holdDays * 24 * 60 * 60 * 1000);
}

export function validatePayoutAmount(
  amountKobo: number,
  availableKobo: number,
  minPayoutKobo: number,
): string | null {
  if (!Number.isInteger(amountKobo) || amountKobo <= 0) return "Enter a valid amount";
  if (amountKobo < minPayoutKobo) return "Amount is below the minimum payout";
  if (amountKobo > availableKobo) return "Amount exceeds your available balance";
  return null;
}
