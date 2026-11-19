/**
 * Vendor payouts. Requesting a payout immediately writes a PAYOUT_DEBIT so the
 * funds are reserved (no double withdrawal). Rejection or a failed transfer
 * writes a PAYOUT_REVERSAL that returns the funds.
 */
import { format } from "date-fns";
import { db, type Prisma, type Tx } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { getGateway } from "@/lib/flutterwave";
import { randomSuffix } from "@/lib/format";
import { formatNaira, MAX_AMOUNT_KOBO } from "@/lib/money";
import type { PayoutStatus } from "@/generated/prisma/enums";
import { validatePayoutAmount } from "../domain/ledger";
import { audit } from "./audit.service";
import { getVendorBalances } from "./ledger.service";
import { emailUser, notify, notifyAdmins } from "./notification.service";
import { getSettings } from "./settings.service";

export async function requestPayout(vendorId: string, amountKobo: number) {
  return db.$transaction(async (tx) => {
    // Serialise payout requests per vendor so concurrent requests can't overdraw.
    await tx.$queryRaw`SELECT id FROM vendor_profile WHERE id = ${vendorId} FOR UPDATE`;

    const vendor = await tx.vendorProfile.findUniqueOrThrow({ where: { id: vendorId } });
    if (vendor.status !== "APPROVED") throw new AppError("Your store is not active");

    if (amountKobo > MAX_AMOUNT_KOBO) {
      throw new AppError(`Payouts are limited to ${formatNaira(MAX_AMOUNT_KOBO)} per request`);
    }
    const settings = await getSettings(tx);
    const balances = await getVendorBalances(vendorId, tx);
    const problem = validatePayoutAmount(amountKobo, balances.availableKobo, settings.minPayoutKobo);
    if (problem) {
      throw new AppError(
        problem === "Amount is below the minimum payout"
          ? `The minimum payout is ${formatNaira(settings.minPayoutKobo)}`
          : problem,
      );
    }

    const payout = await tx.payout.create({
      data: {
        vendorId,
        amountKobo,
        reference: `PO-${format(new Date(), "yyMMdd")}-${randomSuffix(8).toUpperCase()}`,
        bankCode: vendor.bankCode,
        bankName: vendor.bankName,
        accountNumber: vendor.accountNumber,
        accountName: vendor.accountName,
      },
    });
    await tx.ledgerEntry.create({
      data: {
        vendorId,
        payoutId: payout.id,
        type: "PAYOUT_DEBIT",
        amountKobo: -amountKobo,
        description: `Payout request ${payout.reference}`,
        availableAt: new Date(),
      },
    });
    await notifyAdmins(tx, {
      type: "payout.requested",
      title: "New payout request",
      body: `${vendor.storeName} requested ${formatNaira(amountKobo)}.`,
      link: `/admin/payouts`,
    });
    return payout;
  });
}

async function writePayoutReversal(tx: Tx, payout: { id: string; vendorId: string; amountKobo: number; reference: string }, why: string) {
  await tx.ledgerEntry.create({
    data: {
      vendorId: payout.vendorId,
      payoutId: payout.id,
      type: "PAYOUT_REVERSAL",
      amountKobo: payout.amountKobo,
      description: `${why} — ${payout.reference}`,
      availableAt: new Date(),
    },
  });
}

/**
 * Approves a payout. `method = "transfer"` sends money through Flutterwave
 * Transfers; `"manual"` records a payout made outside the system.
 */
export async function approvePayout(adminId: string, payoutId: string, method: "transfer" | "manual") {
  // Claim the payout first so two admins can't both pay it.
  const claimed = await db.payout.updateMany({
    where: { id: payoutId, status: "REQUESTED" },
    data: { status: "PROCESSING", processedById: adminId, method: method === "transfer" ? "flutterwave_transfer" : "manual" },
  });
  if (claimed.count === 0) throw new AppError("This payout is no longer awaiting approval");

  const payout = await db.payout.findUniqueOrThrow({
    where: { id: payoutId },
    include: { vendor: { select: { userId: true, storeName: true, businessEmail: true } } },
  });

  if (method === "manual") {
    await finalisePayout(payout.id, "PAID", { note: "Paid manually", actorId: adminId });
    return { status: "PAID" as const };
  }

  try {
    const result = await getGateway().createTransfer({
      reference: payout.reference,
      amountKobo: payout.amountKobo,
      bankCode: payout.bankCode,
      accountNumber: payout.accountNumber,
      narration: `Agatesedge payout ${payout.reference}`,
    });
    await db.payout.update({ where: { id: payout.id }, data: { providerTransferId: result.id } });
    await db.auditLog.create({
      data: {
        actorId: adminId,
        action: "payout.approve",
        entityType: "Payout",
        entityId: payout.id,
        metadata: { method, transferId: result.id, status: result.status },
      },
    });
    if (result.status === "SUCCESSFUL") await finalisePayout(payout.id, "PAID", { actorId: adminId });
    if (result.status === "FAILED") await finalisePayout(payout.id, "FAILED", { note: "Transfer failed", actorId: adminId });
    return { status: result.status === "SUCCESSFUL" ? ("PAID" as const) : ("PROCESSING" as const) };
  } catch (error) {
    // Release the claim so the admin can retry or pay manually.
    await db.payout.update({ where: { id: payout.id }, data: { status: "REQUESTED", method: null, processedById: null } });
    throw error instanceof AppError ? error : new AppError("Transfer could not be initiated");
  }
}

/** Moves a PROCESSING payout to PAID or FAILED (idempotent). */
export async function finalisePayout(
  payoutId: string,
  status: Extract<PayoutStatus, "PAID" | "FAILED">,
  { note, actorId }: { note?: string; actorId?: string } = {},
) {
  const payout = await db.$transaction(async (tx) => {
    const res = await tx.payout.updateMany({
      where: { id: payoutId, status: "PROCESSING" },
      data: { status, processedAt: new Date(), ...(note ? { note } : {}) },
    });
    if (res.count === 0) return null;
    const payout = await tx.payout.findUniqueOrThrow({
      where: { id: payoutId },
      include: { vendor: { select: { userId: true, businessEmail: true, storeName: true } } },
    });
    if (status === "FAILED") await writePayoutReversal(tx, payout, "Payout failed");
    await notify(tx, {
      userId: payout.vendor.userId,
      type: `payout.${status.toLowerCase()}`,
      title: status === "PAID" ? "Payout sent" : "Payout failed",
      body:
        status === "PAID"
          ? `${formatNaira(payout.amountKobo)} was sent to ${payout.bankName} ••••${payout.accountNumber.slice(-4)}.`
          : `Payout ${payout.reference} failed. The funds were returned to your balance.`,
      link: "/vendor/payouts",
    });
    await audit(tx, {
      actorId: actorId ?? null,
      action: `payout.${status.toLowerCase()}`,
      entityType: "Payout",
      entityId: payout.id,
      metadata: note ? { note } : undefined,
    });
    return payout;
  });
  if (payout && status === "PAID") {
    emailUser(payout.vendor.businessEmail, `Payout ${payout.reference} sent`, {
      heading: "Your payout is on its way",
      body: `${formatNaira(payout.amountKobo)} has been sent to ${payout.bankName} (${payout.accountName}).`,
      ctaLabel: "View payouts",
      ctaHref: "/vendor/payouts",
    });
  }
}

export async function rejectPayout(adminId: string, payoutId: string, reason: string) {
  await db.$transaction(async (tx) => {
    const res = await tx.payout.updateMany({
      where: { id: payoutId, status: "REQUESTED" },
      data: { status: "REJECTED", note: reason, processedAt: new Date(), processedById: adminId },
    });
    if (res.count === 0) throw new AppError("This payout is no longer awaiting approval");
    const payout = await tx.payout.findUniqueOrThrow({ where: { id: payoutId }, include: { vendor: true } });
    await writePayoutReversal(tx, payout, "Payout rejected");
    await notify(tx, {
      userId: payout.vendor.userId,
      type: "payout.rejected",
      title: "Payout rejected",
      body: `Payout ${payout.reference} was rejected: ${reason}. Funds were returned to your balance.`,
      link: "/vendor/payouts",
    });
    await audit(tx, { actorId: adminId, action: "payout.reject", entityType: "Payout", entityId: payoutId, metadata: { reason } });
  });
}

/** Handles Flutterwave `transfer.completed` webhooks (re-verified with the API). */
export async function handleTransferWebhook(transferId: string) {
  const transfer = await getGateway().fetchTransfer(transferId);
  const payout = await db.payout.findUnique({ where: { reference: transfer.reference } });
  if (!payout) throw new NotFoundError("Payout");
  if (transfer.status === "SUCCESSFUL") await finalisePayout(payout.id, "PAID");
  else if (transfer.status === "FAILED") await finalisePayout(payout.id, "FAILED", { note: "Transfer failed at provider" });
}

export async function listVendorPayouts(
  vendorId: string,
  {
    page = 1,
    pageSize = 20,
    status,
    q,
    orderBy,
  }: { page?: number; pageSize?: number; status?: PayoutStatus; q?: string; orderBy?: Prisma.PayoutOrderByWithRelationInput } = {},
) {
  const where: Prisma.PayoutWhereInput = {
    vendorId,
    ...(status ? { status } : {}),
    ...(q ? { reference: { contains: q, mode: "insensitive" } } : {}),
  };
  const [rows, total] = await Promise.all([
    db.payout.findMany({ where, orderBy: orderBy ?? { requestedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    db.payout.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export async function listPayouts({
  status,
  q,
  page = 1,
  pageSize = 20,
  orderBy,
}: {
  status?: PayoutStatus;
  q?: string;
  page?: number;
  pageSize?: number;
  orderBy?: Prisma.PayoutOrderByWithRelationInput;
}) {
  const where: Prisma.PayoutWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" } },
            { vendor: { storeName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.payout.findMany({
      where,
      orderBy: orderBy ?? { requestedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { vendor: { select: { id: true, storeName: true, slug: true } } },
    }),
    db.payout.count({ where }),
    db.payout.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page,
    pageSize,
    statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<PayoutStatus, number>>,
  };
}
