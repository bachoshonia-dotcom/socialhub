"use client";
import { useRouter } from "next/navigation";
import { MessageCircle, ThumbsUp, UserPlus, Tag, Users, Share2, Heart, Flag, Calendar, UserCheck, Rss } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { api, cn, timeAgo } from "@/lib/utils";
import type { Notification } from "@/types";

export const NOTIFICATION_ICONS: Record<string, { icon: typeof ThumbsUp; bg: string }> = {
  reaction: { icon: ThumbsUp, bg: "bg-brand" },
  comment: { icon: MessageCircle, bg: "bg-emerald-500" },
  reply: { icon: MessageCircle, bg: "bg-emerald-500" },
  comment_like: { icon: ThumbsUp, bg: "bg-brand" },
  friend_request: { icon: UserPlus, bg: "bg-brand" },
  friend_accept: { icon: UserCheck, bg: "bg-brand" },
  follow: { icon: Rss, bg: "bg-violet-500" },
  tag: { icon: Tag, bg: "bg-sky-500" },
  group_join: { icon: Users, bg: "bg-indigo-500" },
  share: { icon: Share2, bg: "bg-amber-500" },
  story_like: { icon: Heart, bg: "bg-rose-500" },
  page: { icon: Flag, bg: "bg-orange-500" },
  event: { icon: Calendar, bg: "bg-red-500" },
};

export function NotificationItem({ n, onRead }: { n: Notification; onRead?: () => void }) {
  const router = useRouter();
  const meta = NOTIFICATION_ICONS[n.type] ?? NOTIFICATION_ICONS.reaction;
  const Icon = meta.icon;
  return (
    <button
      onClick={async () => {
        if (!n.isRead) await api(`/api/notifications/${n.id}`, "PATCH", { isRead: true }).catch(() => {});
        onRead?.();
        if (n.link) router.push(n.link);
      }}
      className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-secondary"
    >
      <span className="relative">
        <UserAvatar user={n.actor} className="h-14 w-14" />
        <span className={cn("absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-card text-white", meta.bg)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </span>
      <span className="flex-1">
        <span className={cn("block text-sm leading-snug", n.isRead && "text-muted-foreground")}>
          <b className="text-foreground">{n.actor.name}</b> {n.text}
        </span>
        <span className={cn("text-xs font-semibold", n.isRead ? "text-muted-foreground" : "text-brand")}>{timeAgo(n.createdAt)}</span>
      </span>
      {!n.isRead && <span className="h-3 w-3 shrink-0 rounded-full bg-brand" />}
    </button>
  );
}
