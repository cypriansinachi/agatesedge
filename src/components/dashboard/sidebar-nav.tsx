"use client";

import {
  BadgeDollarSign,
  BarChart3,
  Boxes,
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  type LucideIcon,
  MessageSquareText,
  Package,
  Receipt,
  ScrollText,
  Settings,
  ShoppingBag,
  Store,
  Tags,
  Users,
  Wallet,
  Warehouse,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export const NAV_ICONS = {
  dashboard: LayoutDashboard,
  products: Package,
  inventory: Warehouse,
  orders: ShoppingBag,
  earnings: BarChart3,
  payouts: Wallet,
  reviews: MessageSquareText,
  settings: Settings,
  vendors: Store,
  categories: FolderTree,
  brands: Tags,
  users: Users,
  audit: ScrollText,
  money: BadgeDollarSign,
  receipt: Receipt,
  boxes: Boxes,
  services: Wrench,
  requests: ClipboardList,
} satisfies Record<string, LucideIcon>;

export type NavIcon = keyof typeof NAV_ICONS;

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  exact?: boolean;
  badge?: number;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

function isActive(pathname: string | null, item: NavItem) {
  if (!pathname) return false;
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavList({ sections, pathname }: { sections: NavSection[]; pathname: string | null }) {
  return (
    <>
      {sections.map((section, i) => (
        <SidebarGroup key={section.label ?? i}>
          {section.label && <SidebarGroupLabel>{section.label}</SidebarGroupLabel>}
          <SidebarGroupContent>
            <SidebarMenu>
              {section.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive(pathname, item)} tooltip={item.label}>
                      <Link href={item.href}>
                        <Icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                    {item.badge ? <SidebarMenuBadge>{item.badge}</SidebarMenuBadge> : null}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}

/** Highlights the active link (needs the pathname, so render inside <Suspense>). */
export function SidebarNav({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();
  return <NavList sections={sections} pathname={pathname} />;
}

export function SidebarNavStatic({ sections }: { sections: NavSection[] }) {
  return <NavList sections={sections} pathname={null} />;
}
