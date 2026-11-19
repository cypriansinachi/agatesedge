import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/rbac";
import { listNotifications, unreadCount } from "@/server/services/notification.service";
import { Logo } from "../shared/misc";
import { NotificationBell } from "../shared/notification-bell";
import { ThemeToggle } from "../shared/theme";
import { UserMenu } from "../shared/user-menu";
import { type NavSection, SidebarNav, SidebarNavStatic } from "./sidebar-nav";

/**
 * Shared layout for the vendor center and admin console:
 * collapsible sidebar + sticky top bar with notifications and user menu.
 */
export function DashboardShell({
  area,
  sections,
  children,
}: {
  area: string;
  sections: NavSection[];
  children: ReactNode;
}) {
  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="px-3 py-3">
          <Logo className="group-data-[collapsible=icon]:hidden" />
          <p className="text-muted-foreground px-0.5 text-xs font-medium tracking-wide uppercase group-data-[collapsible=icon]:hidden">
            {area}
          </p>
        </SidebarHeader>
        <SidebarContent>
          <Suspense fallback={<SidebarNavStatic sections={sections} />}>
            <SidebarNav sections={sections} />
          </Suspense>
        </SidebarContent>
        <SidebarFooter>
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground flex items-center gap-2 px-2 py-1.5 text-sm group-data-[collapsible=icon]:hidden"
          >
            <ExternalLink className="size-4" /> Visit storefront
          </Link>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="bg-background/95 sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5" />
          <span className="text-sm font-medium">{area}</span>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <Suspense fallback={<Skeleton className="h-8 w-20" />}>
              <TopbarUser />
            </Suspense>
          </div>
        </header>
        <div className="flex-1 p-4 md:p-6 lg:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function TopbarUser() {
  const user = await getCurrentUser();
  if (!user) return null;
  const [unread, notifications] = await Promise.all([unreadCount(user.id), listNotifications(user.id, 8)]);
  return (
    <>
      <NotificationBell notifications={notifications} unread={unread} allHref="/account/notifications" />
      <UserMenu user={user} />
    </>
  );
}

/** Generic loading placeholder for dashboard pages. */
export function DashboardPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}
