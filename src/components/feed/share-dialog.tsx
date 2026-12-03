"use client";
import { useState } from "react";
import useSWR from "swr";
import { Link2, Send } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";
import { useUIStore } from "@/stores/ui-store";
import { api, sendMessage } from "@/lib/utils";
import type { FriendUser } from "@/types";

export function ShareDialog() {
  const post = useUIStore((s) => s.sharingPost);
  const setPost = useUIStore((s) => s.setSharingPost);
  const bumpFeed = useUIStore((s) => s.bumpFeed);
  const { me } = useMe();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string[]>([]);
  const { data: friends } = useSWR<FriendUser[]>(post ? "/api/friends/list" : null);
  const original = post?.sharedPost ?? post;

  async function shareNow() {
    if (!original) return;
    setSending(true);
    try {
      await api("/api/posts", "POST", { sharedPostId: original.id, content: text });
      toast.success("Shared to your feed");
      bumpFeed();
      setPost(null);
      setText("");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setSending(false);
  }

  async function sendTo(userId: string) {
    if (!original) return;
    await sendMessage({ recipientId: userId }, `${location.origin}/post/${original.id}`);
    setSentTo((s) => [...s, userId]);
  }

  return (
    <Dialog open={!!post} onOpenChange={(o) => { if (!o) { setPost(null); setSentTo([]); } }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Share</DialogTitle></DialogHeader>
        <div className="space-y-4 overflow-y-auto p-4">
          <div className="flex items-center gap-2"><UserAvatar user={me} className="h-10 w-10" /><span className="font-semibold">{me?.name}</span></div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something about this…" className="min-h-[70px] w-full resize-none bg-transparent outline-none" />
          {original && (
            <div className="rounded-xl border p-3 text-sm">
              <p className="font-semibold">{original.author.name}</p>
              <p className="line-clamp-2 text-muted-foreground">{original.content || "Photo"}</p>
            </div>
          )}
          <Button className="w-full" onClick={shareNow} disabled={sending}>{sending ? "Sharing…" : "Share now"}</Button>

          <div>
            <h4 className="mb-2 font-semibold">Send in Messenger</h4>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
              {friends?.map((f) => (
                <button key={f.id} onClick={() => sendTo(f.id)} disabled={sentTo.includes(f.id)} className="flex w-16 shrink-0 flex-col items-center gap-1 text-xs">
                  <UserAvatar user={f} className="h-14 w-14" />
                  <span className="line-clamp-2 text-center">{sentTo.includes(f.id) ? "Sent ✓" : f.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={() => { navigator.clipboard?.writeText(`${location.origin}/post/${original?.id}`); toast.success("Link copied"); }} className="flex flex-col items-center gap-1 text-xs">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary"><Link2 className="h-5 w-5" /></span>Copy link
            </button>
            <a href={`/messages`} className="flex flex-col items-center gap-1 text-xs">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary"><Send className="h-5 w-5" /></span>Messenger
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
