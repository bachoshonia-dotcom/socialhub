"use client";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn, timeAgo } from "@/lib/utils";
import type { ConversationSummary } from "@/types";

export function ConversationAvatar({ c, className }: { c: Pick<ConversationSummary, "isGroup" | "participants" | "name" | "imageUrl">; className?: string }) {
  if (c.isGroup && !c.imageUrl && c.participants.length >= 2) {
    return (
      <span className={cn("relative inline-block h-14 w-14 shrink-0", className)}>
        <span className="absolute right-0 top-0 flex h-[65%] w-[65%]"><UserAvatar user={c.participants[0]} className="h-full w-full" wrapperClassName="h-full w-full" /></span>
        <span className="absolute bottom-0 left-0 flex h-[65%] w-[65%] rounded-full border-2 border-card"><UserAvatar user={c.participants[1]} className="h-full w-full text-xs" wrapperClassName="h-full w-full" /></span>
      </span>
    );
  }
  return <UserAvatar user={c.isGroup ? { name: c.name, avatarUrl: c.imageUrl } : c.participants[0]} className={cn("h-14 w-14", className)} showOnline={!c.isGroup} />;
}

export function ConversationRow({ c, meId, onClick, active }: { c: ConversationSummary; meId?: string; onClick: () => void; active?: boolean }) {
  const last = c.lastMessage;
  const preview = last ? `${last.senderId === meId ? "You: " : c.isGroup ? `${last.sender.name?.split(" ")[0]}: ` : ""}${last.content || (last.audioUrl ? "🎤 Voice message" : "📷 Photo")}` : "Start chatting";
  return (
    <button onClick={onClick} className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-secondary", active && "bg-brand-light dark:bg-brand/15")}>
      <ConversationAvatar c={c} />
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-[15px]", c.unread ? "font-bold" : "font-medium")}>{c.name}</span>
        <span className={cn("flex gap-1 text-[13px]", c.unread ? "font-semibold text-foreground" : "text-muted-foreground")}>
          <span className="truncate">{preview}</span>
          {last && <span className="shrink-0">· {timeAgo(last.createdAt)}</span>}
        </span>
      </span>
      {c.unread && <span className="h-3 w-3 shrink-0 rounded-full bg-brand" />}
    </button>
  );
}
