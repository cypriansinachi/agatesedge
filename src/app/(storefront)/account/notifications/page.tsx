import { Bell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/shared/action-button";
import { EmptyState, PageHeader } from "@/components/shared/misc";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { markNotificationsReadAction } from "@/server/actions/shop";
import { listNotifications } from "@/server/services/notification.service";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Order updates, payouts and account messages."
        actions={
          <ActionButton action={markNotificationsReadAction} variant="outline" size="sm">
            Mark all as read
          </ActionButton>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Notifications />
      </Suspense>
    </div>
  );
}

async function Notifications() {
  const user = await requireUser("/account/notifications");
  const notifications = await listNotifications(user.id, 100);
  if (notifications.length === 0) return <EmptyState icon={<Bell />} title="No notifications yet" />;
  return (
    <Card className="gap-0 py-0">
      <ul className="divide-y">
        {notifications.map((n) => (
          <li key={n.id} className={cn("flex items-start gap-3 p-4", !n.readAt && "bg-primary/5")}>
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-primary")} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{n.title}</p>
              <p className="text-muted-foreground text-sm">{n.body}</p>
              <p className="text-muted-foreground mt-1 text-xs">{formatDateTime(n.createdAt)}</p>
            </div>
            {n.link && (
              <Link href={n.link} className="text-primary shrink-0 text-sm hover:underline">
                Open
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
