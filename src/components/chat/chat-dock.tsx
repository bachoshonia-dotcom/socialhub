"use client";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { X } from "lucide-react";
import { useChatStore } from "@/stores/chat-store";
import type { ConversationDetail } from "@/types";
import { MessageThread } from "./message-thread";
import { ConversationAvatar } from "./conversation-row";

/** Facebook-style floating chat windows at the bottom-right (desktop only). */
export function ChatDock() {
  const pathname = usePathname();
  const { open, minimized, closeChat, toggleMinimize } = useChatStore();
  if (pathname.startsWith("/messages")) return null;
  const windows = open.filter((id) => !minimized.includes(id));
  const bubbles = open.filter((id) => minimized.includes(id));

  return (
    <div className="pointer-events-none fixed bottom-0 right-4 z-40 hidden items-end gap-3 md:flex">
      {windows.map((id) => (
        <div key={id} className="pointer-events-auto h-[455px] w-[328px] overflow-hidden rounded-t-xl border shadow-2xl">
          <MessageThread conversationId={id} compact onClose={() => closeChat(id)} onMinimize={() => toggleMinimize(id)} />
        </div>
      ))}
      {bubbles.length > 0 && (
        <div className="pointer-events-auto mb-4 flex flex-col gap-2">
          {bubbles.map((id) => <Bubble key={id} id={id} onOpen={() => toggleMinimize(id)} onClose={() => closeChat(id)} />)}
        </div>
      )}
    </div>
  );
}

function Bubble({ id, onOpen, onClose }: { id: string; onOpen: () => void; onClose: () => void }) {
  const { data } = useSWR<ConversationDetail>(`/api/conversations/${id}`);
  if (!data) return null;
  return (
    <div className="group relative">
      <button onClick={onOpen} title={data.name} className="rounded-full shadow-lg"><ConversationAvatar c={data} className="h-12 w-12" /></button>
      <button onClick={onClose} className="absolute -right-1 -top-1 hidden rounded-full border bg-card p-0.5 shadow group-hover:block"><X className="h-3 w-3" /></button>
    </div>
  );
}
