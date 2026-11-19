import { db, type DbClient } from "@/lib/db";
import { renderEmail, sendEmail } from "@/lib/email";

export interface NotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}

/** Creates in-app notifications (call inside the business transaction). */
export async function notify(client: DbClient, input: NotificationInput | NotificationInput[]) {
  const rows = Array.isArray(input) ? input : [input];
  if (rows.length === 0) return;
  await client.notification.createMany({ data: rows });
}

export async function notifyAdmins(client: DbClient, input: Omit<NotificationInput, "userId">) {
  const admins = await client.user.findMany({ where: { role: "admin" }, select: { id: true } });
  await notify(
    client,
    admins.map((a) => ({ ...input, userId: a.id })),
  );
}

/** Sends a transactional email (fire-and-forget; never throws). */
export function emailUser(
  to: string,
  subject: string,
  content: { heading: string; body: string; ctaLabel?: string; ctaHref?: string },
) {
  void sendEmail(to, subject, renderEmail(content));
}

export async function listNotifications(userId: string, limit = 20) {
  return db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function unreadCount(userId: string) {
  return db.notification.count({ where: { userId, readAt: null } });
}

export async function markAllRead(userId: string) {
  await db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}

export async function markRead(userId: string, id: string) {
  await db.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
}
