import { db, type DbClient } from "@/lib/db";
import type { PricingSettings } from "../domain/pricing";

export async function getSettings(client: DbClient = db) {
  return client.platformSetting.upsert({ where: { id: "default" }, create: { id: "default" }, update: {} });
}

export async function getPricingSettings(client: DbClient = db): Promise<PricingSettings> {
  const s = await getSettings(client);
  return {
    defaultCommissionBps: s.commissionBps,
    shippingFeeKobo: s.shippingFeeKobo,
    freeShippingMinKobo: s.freeShippingMinKobo,
  };
}

export interface UpdateSettingsInput {
  commissionBps: number;
  holdDays: number;
  shippingFeeKobo: number;
  freeShippingMinKobo: number | null;
  minPayoutKobo: number;
  autoApproveProducts: boolean;
}

export async function updateSettings(actorId: string, input: UpdateSettingsInput) {
  return db.$transaction(async (tx) => {
    const before = await getSettings(tx);
    const after = await tx.platformSetting.update({ where: { id: "default" }, data: input });
    await tx.auditLog.create({
      data: {
        actorId,
        action: "settings.update",
        entityType: "PlatformSetting",
        entityId: "default",
        metadata: { before: { ...before, updatedAt: undefined }, after: input } as object,
      },
    });
    return after;
  });
}
