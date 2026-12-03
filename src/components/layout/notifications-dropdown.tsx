"use client";
import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Bell, CheckCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NotificationItem } from "@/components/notifications/notification-item";
import { Spinner } from "@/components/shared/spinner";
import { api, cn } from "@/lib/utils";
import type { Notification } from "@/types";
import { NavIconButton } from "./nav-icon-button";

export function NotificationsDropdown({ count, onChange }: { count: number; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { data, mutate, isLoading } = useSWR<Notification[]>(open ? `/api/notifications?filter=${filter}` : null);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <NavIconButton active={open} count={count} label="Notifications"><Bell /></NavIconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(360px,calc(100vw-1rem))] p-2">
        <div className="flex items-center justify-between px-2 py-1">
          <h3 className="text-2xl font-bold">Notifications</h3>
          <button
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-brand hover:bg-secondary"
            onClick={async () => { await api("/api/notifications", "PATCH"); mutate(); onChange(); }}
          >
            <CheckCheck className="h-4 w-4" /> Mark all as read
          </button>
        </div>
        <div className="flex gap-2 px-2 py-2">
          {(["all", "unread"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold capitalize", filter === f ? "bg-brand-light text-brand dark:bg-brand/20" : "hover:bg-secondary")}>{f}</button>
          ))}
        </div>
        <div className="max-h-[70vh] overflow-y-auto scrollbar-thin">
          {isLoading && <div className="flex justify-center p-6"><Spinner /></div>}
          {data?.length === 0 && (
            <EmptyState compact illustration="notifications" title={filter === "unread" ? "You're all caught up" : "No notifications yet"} description="Likes, comments and friend requests will show up here." />
          )}
          {data?.map((n) => <NotificationItem key={n.id} n={n} onRead={() => { setOpen(false); onChange(); }} />)}
        </div>
        <Link href="/notifications" onClick={() => setOpen(false)} className="mt-1 block rounded-lg bg-secondary py-2 text-center text-sm font-semibold hover:bg-accent">
          See all notifications
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
