"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { markNotificationsReadAction } from "@/server/actions/shop";
import { ActionForm } from "./action-form";

export interface BellNotification {
  id: string;
  title: string;
  body: string;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export function NotificationBell({
  notifications,
  unread,
  allHref = "/account/notifications",
}: {
  notifications: BellNotification[];
  unread: number;
  allHref?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications (${unread} unread)`}>
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="bg-destructive absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full px-1 text-[10px] leading-4 font-semibold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 && (
            <ActionForm action={markNotificationsReadAction} successToast={false}>
              <button type="submit" className="text-primary text-xs hover:underline">
                Mark all read
              </button>
            </ActionForm>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">You&apos;re all caught up.</p>
        ) : (
          <ScrollArea className="max-h-96">
            <ul className="divide-y">
              {notifications.map((n) => (
                <li key={n.id} className={cn("px-4 py-3", !n.readAt && "bg-primary/5")}>
                  <Link href={n.link ?? allHref} className="block space-y-0.5">
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-muted-foreground line-clamp-2 text-xs">{n.body}</p>
                    <p className="text-muted-foreground text-[11px]">{timeAgo(n.createdAt)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
        <div className="border-t px-4 py-2 text-center">
          <Link href={allHref} className="text-primary text-xs hover:underline">
            View all
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
