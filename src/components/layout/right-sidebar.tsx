"use client";
import { SafeImg } from "@/components/shared/safe-img";
import Link from "next/link";
import useSWR from "swr";
import { Gift, Search, Plus } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ConversationAvatar } from "@/components/chat/conversation-row";
import { useChatStore } from "@/stores/chat-store";
import { api } from "@/lib/utils";
import type { UserLite } from "@/types";

type SidebarData = {
  birthdays: { id: string; name: string; avatarUrl: string | null; days: number }[];
  contacts: UserLite[];
  groupConversations: { id: string; name: string | null; imageUrl: string | null; participants: UserLite[] }[];
  sponsored: { id: string; name: string; category: string; avatarUrl: string | null; coverUrl: string | null; followerCount: number }[];
};


export function RightSidebar() {
  const { data } = useSWR<SidebarData>("/api/sidebar", { refreshInterval: 60_000 });
  const openChat = useChatStore((s) => s.openChat);

  async function chatWith(userId: string) {
    try {
      const { id } = await api<{ id: string }>("/api/conversations", "POST", { userId });
      if (window.innerWidth < 768) window.location.href = `/messages/${id}`;
      else openChat(id);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[300px] shrink-0 overflow-y-auto px-2 py-4 scrollbar-thin xl:block">
      {!!data?.sponsored.length && (
        <>
          <h3 className="px-2 pb-2 font-semibold text-muted-foreground">Sponsored</h3>
          {data.sponsored.map((p) => (
            <Link key={p.id} href={`/pages/${p.id}`} className="group flex items-center gap-3 rounded-xl p-2 transition-all hover:bg-card hover:shadow-soft">
              {p.coverUrl || p.avatarUrl ? (
                <SafeImg src={(p.coverUrl || p.avatarUrl)!} alt="" maxWidth={320} className="h-24 w-24 rounded-2xl bg-secondary object-cover transition-transform duration-300 group-hover:scale-105" />
              ) : (
                <UserAvatar user={{ name: p.name, avatarUrl: null }} className="h-24 w-24 rounded-xl text-2xl" />
              )}
              <span>
                <span className="block text-sm font-semibold">{p.name}</span>
                <span className="text-xs text-muted-foreground">{p.category} · {p.followerCount} follower{p.followerCount === 1 ? "" : "s"}</span>
              </span>
            </Link>
          ))}
        </>
      )}

      {!!data?.birthdays.length && (
        <>
          <div className="my-3 h-px bg-border" />
          <h3 className="px-2 pb-2 font-semibold text-muted-foreground">Birthdays</h3>
          {data.birthdays.map((b) => (
            <button key={b.id} onClick={() => chatWith(b.id)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-all hover:bg-card hover:shadow-soft">
              <Gift className="h-8 w-8 shrink-0 text-pink-500" />
              <span className="text-sm">
                <b>{b.name}</b>{" "}
                {b.days === 0 ? "has a birthday today 🎂 — send a wish!" : `has a birthday in ${b.days} day${b.days > 1 ? "s" : ""}.`}
              </span>
            </button>
          ))}
        </>
      )}

      <div className="my-3 h-px bg-border" />
      <div className="flex items-center justify-between px-2 pb-1">
        <h3 className="font-semibold text-muted-foreground">Contacts</h3>
        <Link href="/messages" className="rounded-full p-2 hover:bg-secondary"><Search className="h-4 w-4 text-muted-foreground" /></Link>
      </div>
      {data?.contacts.map((c) => (
        <button key={c.id} onClick={() => chatWith(c.id)} className="flex w-full items-center gap-3 rounded-xl p-2 transition-all hover:bg-card hover:shadow-soft">
          <UserAvatar user={c} className="h-9 w-9" showOnline />
          <span className="text-[15px] font-medium">{c.name}</span>
        </button>
      ))}
      {data?.contacts.length === 0 && <p className="px-2 text-sm text-muted-foreground">Add friends to chat with them.</p>}

      <div className="my-3 h-px bg-border" />
      <h3 className="px-2 pb-1 font-semibold text-muted-foreground">Group conversations</h3>
      {data?.groupConversations.map((g) => (
        <button key={g.id} onClick={() => openChat(g.id)} className="flex w-full items-center gap-3 rounded-xl p-2 transition-all hover:bg-card hover:shadow-soft">
          <ConversationAvatar c={{ isGroup: true, participants: g.participants, name: g.name ?? "", imageUrl: g.imageUrl }} className="h-9 w-9" />
          <span className="truncate text-[15px] font-medium">{g.name}</span>
        </button>
      ))}
      <Link href="/messages?new=group" className="flex w-full items-center gap-3 rounded-xl p-2 transition-all hover:bg-card hover:shadow-soft">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary"><Plus className="h-5 w-5" /></span>
        <span className="text-[15px] font-medium">Create new group</span>
      </Link>
    </aside>
  );
}
