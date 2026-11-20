import { db } from "@/lib/db";

/** True only when the demo seed has been loaded (never on a clean production install). */
export async function hasDemoAccounts() {
  return (await db.user.count({ where: { email: "admin@demo.test" } })) > 0;
}
