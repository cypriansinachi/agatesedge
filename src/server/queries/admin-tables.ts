/**
 * Whitelisted sortable columns for admin-console tables
 * (URL `?sort=` key -> Prisma orderBy). Shared by the pages and the CSV export route.
 */
import type { Prisma } from "@/lib/db";
import type { SortDir } from "@/lib/table";

type Sortable<O> = Record<string, (dir: SortDir) => O>;

export const ADMIN_SORTABLE = {
  vendors: {
    store: (dir) => ({ storeName: dir }),
    owner: (dir) => ({ user: { name: dir } }),
    email: (dir) => ({ businessEmail: dir }),
    location: (dir) => ({ state: dir }),
    products: (dir) => ({ products: { _count: dir } }),
    status: (dir) => ({ status: dir }),
    applied: (dir) => ({ createdAt: dir }),
  } as Sortable<Prisma.VendorProfileOrderByWithRelationInput>,
  products: {
    name: (dir) => ({ name: dir }),
    vendor: (dir) => ({ vendor: { storeName: dir } }),
    price: (dir) => ({ priceKobo: dir }),
    stock: (dir) => ({ stockQty: dir }),
    status: (dir) => ({ status: dir }),
    featured: (dir) => ({ isFeatured: dir }),
    updated: (dir) => ({ updatedAt: dir }),
  } as Sortable<Prisma.ProductOrderByWithRelationInput>,
  orders: {
    order: (dir) => ({ orderNumber: dir }),
    customer: (dir) => ({ user: { name: dir } }),
    total: (dir) => ({ totalKobo: dir }),
    status: (dir) => ({ status: dir }),
    placed: (dir) => ({ createdAt: dir }),
  } as Sortable<Prisma.OrderOrderByWithRelationInput>,
  payouts: {
    reference: (dir) => ({ reference: dir }),
    vendor: (dir) => ({ vendor: { storeName: dir } }),
    amount: (dir) => ({ amountKobo: dir }),
    requested: (dir) => ({ requestedAt: dir }),
    status: (dir) => ({ status: dir }),
  } as Sortable<Prisma.PayoutOrderByWithRelationInput>,
  users: {
    name: (dir) => ({ name: dir }),
    role: (dir) => ({ role: dir }),
    orders: (dir) => ({ orders: { _count: dir } }),
    joined: (dir) => ({ createdAt: dir }),
  } as Sortable<Prisma.UserOrderByWithRelationInput>,
  reviews: {
    product: (dir) => ({ product: { name: dir } }),
    customer: (dir) => ({ user: { name: dir } }),
    rating: (dir) => ({ rating: dir }),
    visibility: (dir) => ({ isHidden: dir }),
    date: (dir) => ({ createdAt: dir }),
  } as Sortable<Prisma.ReviewOrderByWithRelationInput>,
  audit: {
    time: (dir) => ({ createdAt: dir }),
    actor: (dir) => ({ actor: { name: dir } }),
    action: (dir) => ({ action: dir }),
    entity: (dir) => ({ entityType: dir }),
  } as Sortable<Prisma.AuditLogOrderByWithRelationInput>,
};
