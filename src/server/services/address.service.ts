import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import type { AddressInput } from "@/lib/validators/account";

export async function listAddresses(userId: string) {
  return db.address.findMany({ where: { userId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
}

export async function saveAddress(userId: string, input: AddressInput, addressId?: string) {
  return db.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    const makeDefault = input.isDefault || count === 0;
    if (makeDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });

    const data = { ...input, isDefault: makeDefault };
    if (addressId) {
      const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
      if (!existing) throw new NotFoundError("Address");
      return tx.address.update({ where: { id: addressId }, data });
    }
    return tx.address.create({ data: { ...data, userId } });
  });
}

export async function deleteAddress(userId: string, addressId: string) {
  await db.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw new NotFoundError("Address");
    await tx.address.delete({ where: { id: addressId } });
    if (existing.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
