import { db, type DbClient, type Prisma } from "@/lib/db";
import type { LedgerEntryType } from "@/generated/prisma/enums";

export interface VendorBalances {
  availableKobo: number;
  pendingKobo: number;
  lifetimeNetKobo: number;
  paidOutKobo: number;
  inFlightPayoutKobo: number;
}

/**
 * Balance figures for a vendor wallet:
 *  - available: entries whose hold period has elapsed (withdrawable)
 *  - pending:   entries still on hold (undelivered or within hold days)
 *  - lifetimeNet: sales minus commission and reversals (all time)
 */
export async function getVendorBalances(vendorId: string, client: DbClient = db, now = new Date()): Promise<VendorBalances> {
  const queries = [
    () => client.ledgerEntry.aggregate({ where: { vendorId, availableAt: { lte: now } }, _sum: { amountKobo: true } }),
    () =>
      client.ledgerEntry.aggregate({
        where: { vendorId, OR: [{ availableAt: null }, { availableAt: { gt: now } }] },
        _sum: { amountKobo: true },
      }),
    () =>
      client.ledgerEntry.aggregate({
        where: { vendorId, type: { in: ["SALE_CREDIT", "COMMISSION", "REVERSAL", "ADJUSTMENT"] } },
        _sum: { amountKobo: true },
      }),
    () => client.payout.aggregate({ where: { vendorId, status: "PAID" }, _sum: { amountKobo: true } }),
    () => client.payout.aggregate({ where: { vendorId, status: { in: ["REQUESTED", "PROCESSING"] } }, _sum: { amountKobo: true } }),
  ] as const;
  // A transaction owns a single connection, so its queries must run one at a time.
  const results =
    client === db
      ? await Promise.all(queries.map((q) => q()))
      : await queries.reduce<Promise<unknown[]>>(async (acc, q) => [...(await acc), await q()], Promise.resolve([]));
  const [available, pending, lifetime, paidOut, inFlight] = results as Array<{ _sum: { amountKobo: number | null } }>;
  return {
    availableKobo: available._sum.amountKobo ?? 0,
    pendingKobo: pending._sum.amountKobo ?? 0,
    lifetimeNetKobo: lifetime._sum.amountKobo ?? 0,
    paidOutKobo: paidOut._sum.amountKobo ?? 0,
    inFlightPayoutKobo: inFlight._sum.amountKobo ?? 0,
  };
}

export async function listLedgerEntries(
  vendorId: string,
  page = 1,
  pageSize = 25,
  { orderBy, type, q }: { orderBy?: Prisma.LedgerEntryOrderByWithRelationInput; type?: LedgerEntryType; q?: string } = {},
) {
  const where: Prisma.LedgerEntryWhereInput = {
    vendorId,
    ...(type ? { type } : {}),
    ...(q ? { description: { contains: q, mode: "insensitive" } } : {}),
  };
  const [rows, total] = await Promise.all([
    db.ledgerEntry.findMany({
      where,
      orderBy: orderBy ?? { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        vendorOrder: { select: { id: true, order: { select: { orderNumber: true } } } },
        payout: { select: { reference: true } },
      },
    }),
    db.ledgerEntry.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}
