"use client";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { PenSquare, Search, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { useMe } from "@/hooks/use-me";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ConversationRow } from "@/components/chat/conversation-row";
import { api, cn } from "@/lib/utils";
import type { ConversationSummary, FriendUser } from "@/types";

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return <Suspense><Messenger>{children}</Messenger></Suspense>;
}

function Messenger({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const sp = useSearchParams();
  const { me } = useMe();
  const activeId = pathname.split("/")[2];
  const [q, setQ] = useState("");
  const [newOpen, setNewOpen] = useState<false | "direct" | "group">(false);
  const { data, mutate } = useSWR<ConversationSummary[]>(`/api/conversations?q=${encodeURIComponent(q)}`); // kept live by RealtimeProvider
  useEffect(() => { if (sp.get("new") === "group") setNewOpen("group"); }, [sp]);

  return (
    <div className="flex h-[calc(100dvh-3.5rem-3.5rem)] md:h-[calc(100dvh-3.5rem)]">
      <aside className={cn("w-full flex-col border-r bg-card md:flex md:w-[360px]", activeId ? "hidden" : "flex")}>
        <div className="flex items-center justify-between p-4 pb-2">
          <h1 className="text-2xl font-bold">Chats</h1>
          <div className="flex gap-1">
            <button title="New group" onClick={() => setNewOpen("group")} className="rounded-full bg-secondary p-2 hover:bg-accent"><Users className="h-5 w-5" /></button>
            <button title="New message" onClick={() => setNewOpen("direct")} className="rounded-full bg-secondary p-2 hover:bg-accent"><PenSquare className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="relative px-4 pb-2">
          <Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-[70%] text-muted-foreground" />
          <Input className="rounded-full bg-secondary pl-9" placeholder="Search Messenger" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex-1 overflow-y-auto px-2 scrollbar-thin">
          {data?.map((c) => <ConversationRow key={c.id} c={c} meId={me?.id} active={c.id === activeId} onClick={() => router.push(`/messages/${c.id}`)} />)}
          {data?.length === 0 && <EmptyState compact illustration="messages" title="No conversations" description="Messages with friends will appear here." />}
        </div>
      </aside>
      <section className={cn("flex-1", !activeId && "hidden md:block")}>{children}</section>
      <NewChatDialog mode={newOpen} onClose={() => { setNewOpen(false); if (sp.get("new")) router.replace(pathname); }} onCreated={(id) => { mutate(); router.push(`/messages/${id}`); }} />
    </div>
  );
}

function NewChatDialog({ mode, onClose, onCreated }: { mode: false | "direct" | "group"; onClose: () => void; onCreated: (id: string) => void }) {
  const { data: friends } = useSWR<FriendUser[]>(mode ? "/api/friends/list" : null);
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { setSelected([]); setName(""); setQ(""); }, [mode]);

  async function start(ids: string[]) {
    try {
      const body = mode === "group" ? { userIds: ids, name: name || null } : { userId: ids[0] };
      const { id } = await api<{ id: string }>("/api/conversations", "POST", body);
      onClose();
      onCreated(id);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <Dialog open={!!mode} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{mode === "group" ? "New group chat" : "New message"}</DialogTitle></DialogHeader>
        <div className="space-y-3 overflow-y-auto p-4">
          {mode === "group" && <Input placeholder="Group name (optional)" value={name} onChange={(e) => setName(e.target.value)} />}
          <Input placeholder="Search friends" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="max-h-[50vh] overflow-y-auto">
            {friends?.filter((f) => f.name?.toLowerCase().includes(q.toLowerCase())).map((f) => {
              const on = selected.includes(f.id);
              return (
                <button key={f.id} onClick={() => (mode === "direct" ? start([f.id]) : setSelected(on ? selected.filter((s) => s !== f.id) : [...selected, f.id]))}
                  className={cn("flex w-full items-center gap-3 rounded-lg p-2 hover:bg-secondary", on && "bg-brand-light dark:bg-brand/15")}>
                  <UserAvatar user={f} className="h-10 w-10" showOnline />
                  <span className="flex-1 text-left font-medium">{f.name}</span>
                  {mode === "group" && <span className={cn("h-5 w-5 rounded-full border-2", on && "border-brand bg-brand")} />}
                </button>
              );
            })}
            {friends?.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Add friends to start chatting.</p>}
          </div>
        </div>
        {mode === "group" && <div className="p-4 pt-0"><Button className="w-full" disabled={selected.length < 2} onClick={() => start(selected)}>Create group ({selected.length})</Button></div>}
      </DialogContent>
    </Dialog>
  );
}
