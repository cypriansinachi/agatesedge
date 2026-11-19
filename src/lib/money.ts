/**
 * Money helpers. All amounts are integers in kobo (1 NGN = 100 kobo).
 * Rates are integers in basis points (1% = 100 bps, 100% = 10_000 bps).
 */

export const KOBO_PER_NAIRA = 100;
export const BPS_DENOMINATOR = 10_000;

/**
 * Largest single amount (product price, order total, payout) the system accepts:
 * NGN 20,000,000. Money columns are 32-bit integers (max 2,147,483,647 kobo);
 * aggregates are computed as BIGINT, so only single values are capped.
 * Raising this requires migrating money columns to BIGINT.
 */
export const MAX_AMOUNT_KOBO = 2_000_000_000;

export function nairaToKobo(naira: number): number {
  if (!Number.isFinite(naira)) throw new Error("Invalid amount");
  return Math.round(naira * KOBO_PER_NAIRA);
}

export function koboToNaira(kobo: number): number {
  return kobo / KOBO_PER_NAIRA;
}

const formatterWhole = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const formatterFraction = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats kobo as a Naira string, e.g. 150000 -> "₦1,500". */
export function formatNaira(kobo: number): string {
  const formatter = kobo % KOBO_PER_NAIRA === 0 ? formatterWhole : formatterFraction;
  return formatter.format(kobo / KOBO_PER_NAIRA);
}

/** Compact Naira for dashboards, e.g. 125_000_000 kobo -> "₦1.3M". */
export function formatNairaCompact(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(kobo / KOBO_PER_NAIRA);
}

/** Applies a basis-point rate to an amount, rounding half away from zero. */
export function applyBps(amountKobo: number, bps: number): number {
  if (!Number.isInteger(amountKobo)) throw new Error("amountKobo must be an integer");
  if (!Number.isInteger(bps) || bps < 0 || bps > BPS_DENOMINATOR) {
    throw new Error("bps must be an integer between 0 and 10000");
  }
  const raw = (amountKobo * bps) / BPS_DENOMINATOR;
  return Math.sign(raw) * Math.round(Math.abs(raw));
}

export function bpsToPercent(bps: number): number {
  return bps / 100;
}

export function percentToBps(percent: number): number {
  return Math.round(percent * 100);
}

/** Discount percentage between a compare-at price and the selling price. */
export function discountPercent(priceKobo: number, compareAtKobo?: number | null): number {
  if (!compareAtKobo || compareAtKobo <= priceKobo) return 0;
  return Math.round(((compareAtKobo - priceKobo) / compareAtKobo) * 100);
}
