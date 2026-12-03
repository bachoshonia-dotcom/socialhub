"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { MessageCircle, Search, Maximize2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { useMe } from "@/hooks/use-me";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ConversationRow } from "@/components/chat/conversation-row";
import { useChatStore } from "@/stores/chat-store";
import type { ConversationSummary } from "@/types";
import { NavIconButton } from "./nav-icon-button";

export function MessengerDropdown({ count }: { count: number }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const router = useRouter();
  const { me } = useMe();
  const openChat = useChatStore((s) => s.openChat);
  const { data } = useSWR<ConversationSummary[]>(open ? `/api/conversations?q=${encodeURIComponent(q)}` : null);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <NavIconButton active={open} count={count} label="Messenger"><MessageCircle /></NavIconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(360px,calc(100vw-1rem))] p-2">
        <div className="flex items-center justify-between px-2 py-1">
          <h3 className="text-2xl font-bold">Chats</h3>
          <Link href="/messages" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-secondary" title="Open Messenger"><Maximize2 className="h-4 w-4" /></Link>
        </div>
        <div className="relative px-2 py-2">
          <Search className="absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="rounded-full bg-secondary pl-9" placeholder="Search Messenger" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        </div>
        <div className="max-h-[60vh] overflow-y-auto scrollbar-thin">
          {data?.length === 0 && <EmptyState compact illustration="messages" title="No messages yet" description="Start a chat from a friend's profile or the Contacts list." />}
          {data?.map((c) => (
            <ConversationRow
              key={c.id}
              c={c}
              meId={me?.id}
              onClick={() => {
                setOpen(false);
                if (window.innerWidth < 768) router.push(`/messages/${c.id}`);
                else openChat(c.id);
              }}
            />
          ))}
        </div>
        <Link href="/messages" onClick={() => setOpen(false)} className="mt-1 block py-2 text-center text-sm font-semibold text-brand hover:underline">See all in Messenger</Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
