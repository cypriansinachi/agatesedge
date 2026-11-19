import { db, type DbClient, type Prisma } from "@/lib/db";

export async function audit(
  client: DbClient,
  entry: { actorId: string | null; action: string; entityType: string; entityId: string; metadata?: object },
) {
  await client.auditLog.create({ data: entry });
}

export async function listAuditLogs({
  page = 1,
  pageSize = 30,
  action,
  q,
  orderBy,
}: {
  page?: number;
  pageSize?: number;
  action?: string;
  q?: string;
  orderBy?: Prisma.AuditLogOrderByWithRelationInput;
}) {
  const where: Prisma.AuditLogWhereInput = {
    ...(action ? { action: { startsWith: action } } : {}),
    ...(q
      ? {
          OR: [
            { action: { contains: q, mode: "insensitive" } },
            { entityId: { contains: q, mode: "insensitive" } },
            { actor: { name: { contains: q, mode: "insensitive" } } },
            { actor: { email: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      include: { actor: { select: { name: true, email: true } } },
      orderBy: orderBy ?? { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.auditLog.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}
