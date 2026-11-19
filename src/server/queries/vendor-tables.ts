/**
 * Whitelisted sortable columns for vendor-center tables
 * (URL `?sort=` key -> Prisma orderBy). Shared by the pages and the CSV export route.
 */
import type { Prisma } from "@/lib/db";
import type { SortDir } from "@/lib/table";

type Sortable<O> = Record<string, (dir: SortDir) => O>;

export const VENDOR_SORTABLE = {
  products: {
    name: (dir) => ({ name: dir }),
    sku: (dir) => ({ sku: dir }),
    category: (dir) => ({ category: { name: dir } }),
    price: (dir) => ({ priceKobo: dir }),
    stock: (dir) => ({ stockQty: dir }),
    threshold: (dir) => ({ lowStockThreshold: dir }),
    sold: (dir) => ({ soldCount: dir }),
    status: (dir) => ({ status: dir }),
    updated: (dir) => ({ updatedAt: dir }),
  } as Sortable<Prisma.ProductOrderByWithRelationInput>,
  orders: {
    order: (dir) => ({ order: { orderNumber: dir } }),
    customer: (dir) => ({ order: { user: { name: dir } } }),
    placed: (dir) => ({ createdAt: dir }),
    items: (dir) => ({ items: { _count: dir } }),
    earnings: (dir) => ({ vendorNetKobo: dir }),
    status: (dir) => ({ status: dir }),
  } as Sortable<Prisma.VendorOrderOrderByWithRelationInput>,
  earnings: {
    date: (dir) => ({ createdAt: dir }),
    type: (dir) => ({ type: dir }),
    amount: (dir) => ({ amountKobo: dir }),
  } as Sortable<Prisma.LedgerEntryOrderByWithRelationInput>,
  payouts: {
    reference: (dir) => ({ reference: dir }),
    requested: (dir) => ({ requestedAt: dir }),
    status: (dir) => ({ status: dir }),
    amount: (dir) => ({ amountKobo: dir }),
  } as Sortable<Prisma.PayoutOrderByWithRelationInput>,
};
