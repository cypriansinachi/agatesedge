import { describe, expect, it } from "vitest";
import { computeBalances, type LedgerLike, releaseDate, validatePayoutAmount } from "@/server/domain/ledger";

const NOW = new Date("2026-11-13T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs);

describe("computeBalances", () => {
  it("treats entries with availableAt = null as pending (on hold)", () => {
    const entries: LedgerLike[] = [
      { type: "SALE_CREDIT", amountKobo: 1_000_000, availableAt: null },
      { type: "COMMISSION", amountKobo: -100_000, availableAt: null },
    ];
    expect(computeBalances(entries, NOW)).toEqual({ availableKobo: 0, pendingKobo: 900_000, totalKobo: 900_000 });
  });

  it("treats entries whose availableAt has passed (or is exactly now) as available", () => {
    const entries: LedgerLike[] = [
      { type: "SALE_CREDIT", amountKobo: 500_000, availableAt: at(-DAY) },
      { type: "SALE_CREDIT", amountKobo: 200_000, availableAt: NOW },
    ];
    expect(computeBalances(entries, NOW)).toEqual({ availableKobo: 700_000, pendingKobo: 0, totalKobo: 700_000 });
  });

  it("treats entries with a future availableAt as pending", () => {
    const entries: LedgerLike[] = [{ type: "SALE_CREDIT", amountKobo: 300_000, availableAt: at(1) }];
    expect(computeBalances(entries, NOW)).toEqual({ availableKobo: 0, pendingKobo: 300_000, totalKobo: 300_000 });
  });

  it("nets credits, commission, payouts and reversals across both buckets", () => {
    const entries: LedgerLike[] = [
      { type: "SALE_CREDIT", amountKobo: 1_250_000, availableAt: at(-3 * DAY) },
      { type: "COMMISSION", amountKobo: -100_000, availableAt: at(-3 * DAY) },
      { type: "PAYOUT_DEBIT", amountKobo: -600_000, availableAt: at(-DAY) },
      { type: "PAYOUT_REVERSAL", amountKobo: 600_000, availableAt: at(-60_000) },
      { type: "PAYOUT_DEBIT", amountKobo: -500_000, availableAt: at(-1000) },
      { type: "SALE_CREDIT", amountKobo: 400_000, availableAt: at(2 * DAY) },
      { type: "COMMISSION", amountKobo: -40_000, availableAt: at(2 * DAY) },
      { type: "SALE_CREDIT", amountKobo: 90_000, availableAt: null },
    ];
    const b = computeBalances(entries, NOW);
    expect(b.availableKobo).toBe(650_000);
    expect(b.pendingKobo).toBe(450_000);
    expect(b.totalKobo).toBe(1_100_000);
  });

  it("returns zeros for an empty ledger", () => {
    expect(computeBalances([], NOW)).toEqual({ availableKobo: 0, pendingKobo: 0, totalKobo: 0 });
  });
});

describe("releaseDate", () => {
  it("adds the hold period to the delivery date", () => {
    expect(releaseDate(NOW, 3).toISOString()).toBe("2026-11-16T12:00:00.000Z");
  });

  it("releases immediately with a 0-day hold", () => {
    expect(releaseDate(NOW, 0).getTime()).toBe(NOW.getTime());
  });
});

describe("validatePayoutAmount", () => {
  const MIN = 500_000; // NGN 5,000

  it("accepts an amount between the minimum and the available balance", () => {
    expect(validatePayoutAmount(600_000, 1_000_000, MIN)).toBeNull();
    expect(validatePayoutAmount(MIN, 1_000_000, MIN)).toBeNull();
    expect(validatePayoutAmount(1_000_000, 1_000_000, MIN)).toBeNull();
  });

  it("rejects zero, negative and fractional amounts", () => {
    expect(validatePayoutAmount(0, 1_000_000, MIN)).toBe("Enter a valid amount");
    expect(validatePayoutAmount(-100, 1_000_000, MIN)).toBe("Enter a valid amount");
    expect(validatePayoutAmount(600_000.5, 1_000_000, MIN)).toBe("Enter a valid amount");
  });

  it("rejects amounts below the minimum payout", () => {
    expect(validatePayoutAmount(499_999, 1_000_000, MIN)).toBe("Amount is below the minimum payout");
  });

  it("rejects amounts above the available balance", () => {
    expect(validatePayoutAmount(1_000_001, 1_000_000, MIN)).toBe("Amount exceeds your available balance");
    expect(validatePayoutAmount(MIN, 0, MIN)).toBe("Amount exceeds your available balance");
  });
});
