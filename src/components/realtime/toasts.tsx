"use client";
import { X } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { NOTIFICATION_ICONS } from "@/components/notifications/notification-item";
import type { Message, Notification } from "@/types";

/** Facebook-style notification toast (bottom-left): avatar + type icon + text. Click opens the target. */
export function NotificationToast({ n, onOpen, onClose }: { n: Notification; onOpen: () => void; onClose: () => void }) {
  const meta = NOTIFICATION_ICONS[n.type] ?? NOTIFICATION_ICONS.reaction;
  return (
    <div role="status" className="group relative flex w-[356px] max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border bg-card p-3 pr-8 text-card-foreground shadow-xl">
      <button onClick={onOpen} className="flex flex-1 items-center gap-3 text-left">
        <span className="relative shrink-0">
          <UserAvatar user={n.actor} className="h-14 w-14" />
          <span className={`absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full text-white ${meta.bg}`}>
            <meta.icon className="h-3.5 w-3.5" />
          </span>
        </span>
        <span className="min-w-0">
          <span className="line-clamp-3 text-sm leading-snug"><b>{n.actor.name}</b> {n.text}</span>
          <span className="text-xs font-semibold text-brand">a few seconds ago</span>
        </span>
      </button>
      <button onClick={onClose} aria-label="Dismiss" className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground hover:bg-secondary"><X className="h-4 w-4" /></button>
    </div>
  );
}

export function MessageToast({ m, onOpen }: { m: Message; onOpen: () => void }) {
  return (
    <button onClick={onOpen} role="status" className="flex w-[356px] max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border bg-card p-3 text-left text-card-foreground shadow-xl">
      <UserAvatar user={m.sender} className="h-12 w-12" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{m.sender.name}</span>
        <span className="line-clamp-2 text-sm text-muted-foreground">{m.content || (m.audioUrl ? "🎤 Voice message" : "📷 Sent a photo")}</span>
      </span>
    </button>
  );
}
