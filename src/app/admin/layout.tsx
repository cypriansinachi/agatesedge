import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type { NavSection } from "@/components/dashboard/sidebar-nav";

export const metadata: Metadata = { title: { default: "Admin Console", template: "%s · Admin Console" } };

const NAV: NavSection[] = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: "dashboard", exact: true }],
  },
  {
    label: "Marketplace",
    items: [
      { href: "/admin/vendors", label: "Vendors", icon: "vendors" },
      { href: "/admin/products", label: "Products", icon: "products" },
      { href: "/admin/services", label: "Services", icon: "services" },
      { href: "/admin/categories", label: "Categories", icon: "categories" },
      { href: "/admin/brands", label: "Brands", icon: "brands" },
      { href: "/admin/reviews", label: "Reviews", icon: "reviews" },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: "orders" },
      { href: "/admin/payouts", label: "Payouts", icon: "payouts" },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/users", label: "Users", icon: "users" },
      { href: "/admin/settings", label: "Settings", icon: "settings" },
      { href: "/admin/audit-log", label: "Audit log", icon: "audit" },
    ],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell area="Admin Console" sections={NAV}>
      {/* Inline-size containment stops wide tables from stretching the sidebar inset
          (a flex item without min-w-0); tables scroll inside their cards instead. */}
      <div className="[contain:inline-size]">{children}</div>
    </DashboardShell>
  );
}
