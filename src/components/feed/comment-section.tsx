"use client";
import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { MoreHorizontal, SendHorizonal, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useMe } from "@/hooks/use-me";
import { api, cn, timeAgo } from "@/lib/utils";
import type { Comment } from "@/types";

export function CommentSection({ postId, postAuthorId, onCountChange }: { postId: string; postAuthorId: string; onCountChange: (d: number) => void }) {
  const { data, mutate, isLoading } = useSWR<Comment[]>(`/api/posts/${postId}/comment`);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);

  async function add(content: string, parentId?: string) {
    await api(`/api/posts/${postId}/comment`, "POST", { content, parentId });
    onCountChange(1);
    await mutate();
  }

  return (
    <div className="space-y-2 px-4 pb-3">
      {isLoading && [0, 1].map((i) => (
        <div key={i} className="flex gap-2" aria-hidden><Skeleton className="h-8 w-8 rounded-full" /><Skeleton className={cn("h-14 rounded-2xl", i ? "w-1/2" : "w-2/3")} /></div>
      ))}
      {data?.map((c) => (
        <CommentItem
          key={c.id}
          c={c}
          depth={0}
          postAuthorId={postAuthorId}
          onReply={(id, name) => setReplyTo({ id, name })}
          replyTo={replyTo}
          onSubmitReply={async (content) => { await add(content, replyTo?.id); setReplyTo(null); }}
          onChanged={(d) => { if (d) onCountChange(d); mutate(); }}
        />
      ))}
      <CommentInput onSubmit={(t) => add(t)} autoFocus={false} />
    </div>
  );
}

function CommentItem({
  c, depth, postAuthorId, onReply, replyTo, onSubmitReply, onChanged,
}: {
  c: Comment; depth: number; postAuthorId: string;
  onReply: (id: string, name: string) => void;
  replyTo: { id: string; name: string } | null;
  onSubmitReply: (content: string) => Promise<void>;
  onChanged: (delta: number) => void;
}) {
  const { me } = useMe();
  const [liked, setLiked] = useState(c.likedByMe);
  const [likes, setLikes] = useState(c.likeCount);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(c.content);
  const [showReplies, setShowReplies] = useState(depth > 0 || c.replies.length <= 2);
  const canDelete = me?.id === c.author.id || me?.id === postAuthorId;

  async function like() {
    setLiked(!liked);
    setLikes(likes + (liked ? -1 : 1));
    await api(`/api/comments/${c.id}/like`).catch(() => { setLiked(liked); setLikes(likes); });
  }
  const countAll = (x: Comment): number => 1 + x.replies.reduce((s, r) => s + countAll(r), 0);

  return (
    <div className={cn(depth > 0 && "ml-10")}>
      <div className="group flex gap-2">
        <UserAvatar user={c.author} className={depth ? "h-7 w-7" : "h-8 w-8"} link />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            {editing ? (
              <form
                className="flex-1"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api(`/api/comments/${c.id}`, "PATCH", { content: text });
                  setEditing(false);
                  onChanged(0);
                }}
              >
                <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} className="w-full rounded-2xl bg-secondary px-3 py-2 text-sm outline-none" />
                <span className="text-xs text-muted-foreground">Press Esc to cancel</span>
              </form>
            ) : (
              <div className="relative max-w-full rounded-2xl bg-secondary px-3 py-2">
                <Link href={`/profile/${c.author.id}`} className="text-[13px] font-semibold hover:underline">{c.author.name}</Link>
                <p className="whitespace-pre-wrap break-words text-[15px]">{c.content}</p>
                {likes > 0 && (
                  <span className="absolute -bottom-2 -right-3 flex items-center gap-0.5 rounded-full border bg-card px-1 text-xs shadow-sm">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand"><ThumbsUp className="h-2.5 w-2.5 fill-white text-white" /></span>{likes}
                  </span>
                )}
              </div>
            )}
            {canDelete && !editing && (
              <DropdownMenu>
                <DropdownMenuTrigger className="rounded-full p-1.5 opacity-0 hover:bg-secondary group-hover:opacity-100 data-[state=open]:opacity-100"><MoreHorizontal className="h-4 w-4" /></DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {me?.id === c.author.id && <DropdownMenuItem onSelect={() => setEditing(true)}>Edit</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={async () => { await api(`/api/comments/${c.id}`, "DELETE"); toast.success("Comment deleted"); onChanged(-countAll(c)); }}>Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <div className="flex gap-3 px-3 pt-0.5 text-xs font-semibold text-muted-foreground">
            <span className="font-normal">{timeAgo(c.createdAt)}</span>
            <button onClick={like} className={cn("hover:underline", liked && "text-brand")}>Like</button>
            <button onClick={() => onReply(depth > 0 && c.parentId ? c.parentId : c.id, c.author.name ?? "")} className="hover:underline">Reply</button>
          </div>
        </div>
      </div>

      {c.replies.length > 0 && !showReplies && (
        <button onClick={() => setShowReplies(true)} className="ml-10 mt-1 text-sm font-semibold text-muted-foreground hover:underline">
          View {c.replies.length} replies
        </button>
      )}
      {showReplies && (
        <div className="mt-2 space-y-2">
          {c.replies.map((r) => (
            <CommentItem key={r.id} c={r} depth={Math.min(depth + 1, 2)} postAuthorId={postAuthorId} onReply={onReply} replyTo={replyTo} onSubmitReply={onSubmitReply} onChanged={onChanged} />
          ))}
        </div>
      )}
      {replyTo?.id === c.id && (
        <div className="ml-10 mt-2">
          <CommentInput autoFocus initial={`@${replyTo.name.split(" ")[0]} `} placeholder={`Reply to ${replyTo.name}…`} onSubmit={onSubmitReply} />
        </div>
      )}
    </div>
  );
}

function CommentInput({ onSubmit, autoFocus, placeholder = "Write a comment…", initial = "" }: { onSubmit: (t: string) => Promise<void>; autoFocus?: boolean; placeholder?: string; initial?: string }) {
  const { me } = useMe();
  const [text, setText] = useState(initial);
  const [sending, setSending] = useState(false);
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim() || sending) return;
        setSending(true);
        try { await onSubmit(text.trim()); setText(""); } catch (err) { toast.error((err as Error).message); }
        setSending(false);
      }}
    >
      <UserAvatar user={me} className="h-8 w-8" />
      <div className="flex flex-1 items-center rounded-full bg-secondary pr-1">
        <input autoFocus={autoFocus} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="h-9 flex-1 bg-transparent px-3 text-[15px] outline-none" />
        <button disabled={!text.trim() || sending} className="rounded-full p-1.5 text-brand disabled:text-muted-foreground"><SendHorizonal className="h-4 w-4" /></button>
      </div>
    </form>
  );
}
