"use client";
import { useState } from "react";
import useSWR from "swr";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationItem } from "@/components/notifications/notification-item";
import { PageSpinner } from "@/components/shared/spinner";
import { EmptyState } from "@/components/shared/empty-state";
import { useBadges } from "@/hooks/use-badges";
import { api, cn } from "@/lib/utils";
import type { Notification } from "@/types";

export default function NotificationsPage() {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { data, mutate } = useSWR<Notification[]>(`/api/notifications?filter=${filter}`);
  const { refresh } = useBadges();
  return (
    <main className="mx-auto max-w-[680px] px-0 py-4 sm:px-4">
      <div className="card p-3">
        <div className="flex items-center justify-between px-2">
          <h1 className="text-2xl font-bold">Notifications</h1>
          <Button variant="ghost" size="sm" className="text-brand" onClick={async () => { await api("/api/notifications", "PATCH"); mutate(); refresh(); }}>
            <CheckCheck /> Mark all as read
          </Button>
        </div>
        <div className="flex gap-2 p-2">
          {(["all", "unread"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold capitalize", filter === f ? "bg-brand-light text-brand dark:bg-brand/20" : "hover:bg-secondary")}>{f}</button>
          ))}
        </div>
        {!data ? <PageSpinner /> : data.length === 0 ? (
          <EmptyState compact illustration="notifications" title="You're all caught up" description="Likes, comments and friend requests will show up here the moment they happen." />
        ) : data.map((n) => <NotificationItem key={n.id} n={n} onRead={() => { mutate(); refresh(); }} />)}
      </div>
    </main>
  );
}
