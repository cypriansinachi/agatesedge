/**
 * Splits a multi-vendor cart into one shipment per vendor and computes
 * shipping, platform commission and the vendor's net amount.
 */
import { applyBps } from "@/lib/money";

export interface PricingLine {
  productId: string;
  vendorId: string;
  name: string;
  image: string | null;
  unitPriceKobo: number;
  quantity: number;
}

export interface PricingSettings {
  defaultCommissionBps: number;
  shippingFeeKobo: number;
  freeShippingMinKobo: number | null;
}

export interface VendorGroup {
  vendorId: string;
  items: Array<PricingLine & { lineTotalKobo: number }>;
  subtotalKobo: number;
  shippingKobo: number;
  commissionBps: number;
  commissionKobo: number;
  vendorNetKobo: number;
}

export interface CheckoutQuote {
  groups: VendorGroup[];
  subtotalKobo: number;
  shippingKobo: number;
  totalKobo: number;
}

export function shippingFor(subtotalKobo: number, settings: PricingSettings): number {
  if (settings.freeShippingMinKobo != null && subtotalKobo >= settings.freeShippingMinKobo) return 0;
  return settings.shippingFeeKobo;
}

/**
 * @param commissionOverrides vendorId -> commission bps (vendor-specific rate)
 */
export function quoteCheckout(
  lines: PricingLine[],
  settings: PricingSettings,
  commissionOverrides: Record<string, number | null | undefined> = {},
): CheckoutQuote {
  const byVendor = new Map<string, VendorGroup>();

  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new Error("Invalid quantity");
    if (!Number.isInteger(line.unitPriceKobo) || line.unitPriceKobo < 0) throw new Error("Invalid price");

    let group = byVendor.get(line.vendorId);
    if (!group) {
      group = {
        vendorId: line.vendorId,
        items: [],
        subtotalKobo: 0,
        shippingKobo: 0,
        commissionBps: commissionOverrides[line.vendorId] ?? settings.defaultCommissionBps,
        commissionKobo: 0,
        vendorNetKobo: 0,
      };
      byVendor.set(line.vendorId, group);
    }
    const lineTotalKobo = line.unitPriceKobo * line.quantity;
    group.items.push({ ...line, lineTotalKobo });
    group.subtotalKobo += lineTotalKobo;
  }

  const groups = [...byVendor.values()].map((g) => {
    const shippingKobo = shippingFor(g.subtotalKobo, settings);
    // Commission is charged on product subtotal only; shipping passes through to the vendor.
    const commissionKobo = applyBps(g.subtotalKobo, g.commissionBps);
    return {
      ...g,
      shippingKobo,
      commissionKobo,
      vendorNetKobo: g.subtotalKobo + shippingKobo - commissionKobo,
    };
  });

  const subtotalKobo = groups.reduce((sum, g) => sum + g.subtotalKobo, 0);
  const shippingKobo = groups.reduce((sum, g) => sum + g.shippingKobo, 0);
  return { groups, subtotalKobo, shippingKobo, totalKobo: subtotalKobo + shippingKobo };
}
