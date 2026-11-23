import { db } from "@/lib/db";

export type DemoAccount = { label: string; email: string };

const DEMO_ACCOUNTS: DemoAccount[] = [
  { label: "Customer", email: "customer@demo.test" },
  { label: "Vendor", email: "vendor1@demo.test" },
  { label: "Engineer", email: "vendor8@demo.test" },
  { label: "Admin", email: "admin@demo.test" },
];

/**
 * The demo sign-ins that exist in this database, for the shortcut box on the sign-in
 * page. Empty on a clean production install. A live site loaded with
 * SEED_DEMO_DATA=true has the customer, vendor and engineer but never a demo admin.
 */
export async function getDemoAccounts(): Promise<DemoAccount[]> {
  const found = await db.user.findMany({
    where: { email: { in: DEMO_ACCOUNTS.map((a) => a.email) } },
    select: { email: true },
  });
  const present = new Set(found.map((u) => u.email));
  return DEMO_ACCOUNTS.filter((a) => present.has(a.email));
}
