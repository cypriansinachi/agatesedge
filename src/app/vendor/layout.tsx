import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type { NavSection } from "@/components/dashboard/sidebar-nav";

export const metadata: Metadata = { title: { default: "Vendor Center", template: "%s · Vendor Center" } };

const NAV: NavSection[] = [
  {
    items: [{ href: "/vendor", label: "Dashboard", icon: "dashboard", exact: true }],
  },
  {
    label: "Catalog",
    items: [
      { href: "/vendor/products", label: "Products", icon: "products" },
      { href: "/vendor/inventory", label: "Inventory", icon: "inventory" },
      { href: "/vendor/reviews", label: "Reviews", icon: "reviews" },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/vendor/orders", label: "Orders", icon: "orders" },
      { href: "/vendor/earnings", label: "Earnings", icon: "earnings" },
      { href: "/vendor/payouts", label: "Payouts", icon: "payouts" },
    ],
  },
  {
    label: "Services",
    items: [
      { href: "/vendor/services", label: "My services", icon: "services" },
      { href: "/vendor/service-requests", label: "Service requests", icon: "requests" },
    ],
  },
  {
    label: "Store",
    items: [{ href: "/vendor/settings", label: "Store settings", icon: "settings" }],
  },
];

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell area="Vendor Center" sections={NAV}>
      {children}
    </DashboardShell>
  );
}
