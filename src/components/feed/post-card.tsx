"use client";
import { useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, EyeOff, Flag, Globe, Link2, MapPin, MessageCircle, MoreHorizontal, Pencil, Share2, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";
import { useUIStore } from "@/stores/ui-store";
import { REACTIONS } from "@/lib/constants";
import { api, cn, timeAgo } from "@/lib/utils";
import { PrivacyIcon } from "./privacy";
import type { BasePost, Post } from "@/types";
import { PostImages } from "./post-images";
import { ReactionButton } from "./reaction-button";
import { CommentSection } from "./comment-section";

const REPORT_REASONS = ["Spam", "Nudity", "Violence", "Harassment", "False information", "Hate speech", "Something else"];

function PostHeader({ post, children }: { post: BasePost; children?: React.ReactNode }) {
  const author = post.page ? { id: post.page.id, name: post.page.name, avatarUrl: post.page.avatarUrl } : post.author;
  const href = post.page ? `/pages/${post.page.id}` : `/profile/${post.author.id}`;
  return (
    <div className="flex items-start gap-3 px-5 pt-5">
      <Link href={href} className="shrink-0 transition-transform hover:scale-105"><UserAvatar user={author} className="h-11 w-11 ring-2 ring-background" /></Link>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-[15px] leading-snug">
          <Link href={href} className="font-semibold tracking-tight hover:underline">{author.name}</Link>
          {post.feeling && <span className="text-muted-foreground"> is feeling <b className="font-semibold text-foreground">{post.feeling}</b></span>}
          {post.location && <span className="text-muted-foreground"> at <b className="font-semibold text-foreground">{post.location}</b></span>}
          {post.tags.length > 0 && (
            <span className="text-muted-foreground"> with{" "}
              {post.tags.map((t, i) => (
                <span key={t.user.id}>{i > 0 && (i === post.tags.length - 1 ? " and " : ", ")}<Link href={`/profile/${t.user.id}`} className="font-semibold text-foreground hover:underline">{t.user.name}</Link></span>
              ))}
            </span>
          )}
          {post.group && <span className="text-muted-foreground"> ▸ <Link href={`/groups/${post.group.id}`} className="font-semibold text-foreground hover:underline">{post.group.name}</Link></span>}
        </p>
        <p className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground">
          <Link href={`/post/${post.id}`} className="hover:underline">{timeAgo(post.createdAt)}</Link>
          {post.updatedAt !== post.createdAt && new Date(post.updatedAt).getTime() - new Date(post.createdAt).getTime() > 2000 && <span>· Edited</span>}
          · {post.group ? <Users className="h-3 w-3" /> : <PrivacyIcon privacy={post.privacy} />}
        </p>
      </div>
      {children}
    </div>
  );
}

function PostBody({ post, onDoubleTap }: { post: BasePost; onDoubleTap?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const long = post.content.length > 300;
  const big = !post.images.length && !post.video && post.content.length < 90;
  return (
    <>
      {post.content && (
        <p className={cn("whitespace-pre-wrap break-words px-5 pb-4 pt-3", big ? "font-display text-[26px] font-semibold leading-tight tracking-tight" : "text-[15.5px] leading-relaxed")}>
          {long && !expanded ? post.content.slice(0, 300) + "… " : post.content}
          {long && !expanded && <button onClick={() => setExpanded(true)} className="font-semibold text-brand hover:underline">See more</button>}
        </p>
      )}
      {post.video && <div className="px-3 pb-1"><video src={post.video} controls playsInline preload="metadata" className="max-h-[680px] w-full rounded-2xl bg-black" /></div>}
      <PostImages images={post.images} onDoubleTap={onDoubleTap} />
    </>
  );
}

export function PostCard({ post: initial, onRemove }: { post: Post; onRemove?: (id: string) => void }) {
  const { me } = useMe();
  const setEditingPost = useUIStore((s) => s.setEditingPost);
  const setSharingPost = useUIStore((s) => s.setSharingPost);
  const [post, setPost] = useState(initial);
  const [showComments, setShowComments] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const isMine = me?.id === post.userId;

  async function react(type: string | null) {
    const prev = post;
    const counts = { ...post.reactionCounts };
    if (post.myReaction) counts[post.myReaction] = Math.max(0, (counts[post.myReaction] ?? 1) - 1);
    if (type) counts[type] = (counts[type] ?? 0) + 1;
    setPost({ ...post, myReaction: type, reactionCounts: counts, reactionTotal: post.reactionTotal + (type ? 1 : 0) - (post.myReaction ? 1 : 0) });
    try {
      await api(`/api/posts/${post.id}/like`, type ? "POST" : "DELETE", type ? { reactionType: type } : undefined);
    } catch (e) {
      setPost(prev);
      toast.error((e as Error).message);
    }
  }

  async function action(a: "save" | "hide") {
    const res = await api<{ saved?: boolean }>(`/api/posts/${post.id}/action`, "POST", { action: a });
    if (a === "save") {
      setPost({ ...post, saved: !!res.saved });
      toast.success(res.saved ? "Saved to your items" : "Removed from saved");
    } else setHidden(true);
  }

  async function remove() {
    if (!confirm("Delete this post? This can't be undone.")) return;
    await api(`/api/posts/${post.id}`, "DELETE");
    toast.success("Post deleted");
    onRemove?.(post.id);
  }

  if (hidden) {
    return (
      <div className="card card-static flex items-center justify-between p-4">
        <div className="flex items-center gap-3"><EyeOff className="h-5 w-5" /><div><p className="font-semibold">Post hidden</p><p className="text-sm text-muted-foreground">You won&apos;t see this post in your feed.</p></div></div>
        <Button variant="secondary" size="sm" onClick={() => { setHidden(false); onRemove?.(post.id); }}><X /></Button>
      </div>
    );
  }

  const topReactions = REACTIONS.filter((r) => post.reactionCounts[r.type]).sort((a, b) => post.reactionCounts[b.type] - post.reactionCounts[a.type]).slice(0, 3);
  const reactionLabel = post.myReaction
    ? post.reactionTotal > 1 ? `You and ${post.reactionTotal - 1} other${post.reactionTotal > 2 ? "s" : ""}` : "You"
    : post.reactionTotal;

  return (
    <article className="card">
      <PostHeader post={post}>
        <DropdownMenu>
          <DropdownMenuTrigger className="-mr-2 rounded-full p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground" aria-label="Post options"><MoreHorizontal className="h-5 w-5" /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuItem onSelect={() => action("save")}>{post.saved ? <BookmarkCheck /> : <Bookmark />}{post.saved ? "Unsave post" : "Save post"}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => { navigator.clipboard?.writeText(`${location.origin}/post/${post.id}`); toast.success("Link copied"); }}><Link2 />Copy link</DropdownMenuItem>
            <DropdownMenuSeparator />
            {isMine ? (
              <>
                <DropdownMenuItem onSelect={() => setEditingPost(post)}><Pencil />Edit post</DropdownMenuItem>
                <DropdownMenuItem onSelect={remove} className="text-destructive"><Trash2 />Delete post</DropdownMenuItem>
              </>
            ) : (
              <>
                <DropdownMenuItem onSelect={() => action("hide")}><EyeOff />Hide post</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setReportOpen(true)}><Flag />Report post</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </PostHeader>

      <PostBody post={post} onDoubleTap={() => { if (!post.myReaction) react("LOVE"); }} />

      {post.sharedPost && (
        <div className="mx-4 mb-3 overflow-hidden rounded-2xl border bg-background/40 pb-2">
          <PostHeader post={post.sharedPost} />
          <PostBody post={post.sharedPost} />
        </div>
      )}
      {post.sharedPostId && !post.sharedPost && (
        <div className="mx-4 mb-3 rounded-2xl border bg-secondary p-4 text-sm text-muted-foreground">This content isn&apos;t available right now.</div>
      )}

      {(post.reactionTotal > 0 || post.commentCount > 0 || post.shareCount > 0) && (
        <div className="flex items-center justify-between px-5 pb-2 pt-3 text-[14px] text-muted-foreground">
          <div className="flex items-center gap-1.5" title={post.reactorNames.filter(Boolean).join(", ")}>
            {post.reactionTotal > 0 && (
              <>
                <span className="flex -space-x-1.5">{topReactions.map((r) => <span key={r.type} className="flex h-6 w-6 items-center justify-center rounded-full bg-card text-[15px] leading-none shadow-sm ring-2 ring-card">{r.emoji}</span>)}</span>
                <span className="hover:underline">{reactionLabel}</span>
              </>
            )}
          </div>
          <div className="flex gap-3">
            {post.commentCount > 0 && <button onClick={() => setShowComments(true)} className="hover:underline">{post.commentCount} comment{post.commentCount > 1 && "s"}</button>}
            {post.shareCount > 0 && <span>{post.shareCount} share{post.shareCount > 1 && "s"}</span>}
          </div>
        </div>
      )}

      <div className="mx-3 mb-2 flex gap-1 border-t border-border/60 pt-1.5">
        <ReactionButton current={post.myReaction} onReact={react} />
        <button onClick={() => setShowComments((v) => !v)} className="flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-[15px] font-semibold text-muted-foreground transition-all hover:bg-secondary active:scale-95">
          <MessageCircle className="h-5 w-5" /> Comment
        </button>
        <button onClick={() => setSharingPost(post)} className="flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-[15px] font-semibold text-muted-foreground transition-all hover:bg-secondary active:scale-95">
          <Share2 className="h-5 w-5" /> Share
        </button>
      </div>

      {showComments && (
        <div className="border-t border-border/60 px-1 pb-2 pt-3 animate-in fade-in slide-in-from-top-1">
          <CommentSection postId={post.id} postAuthorId={post.userId} onCountChange={(d) => setPost((p) => ({ ...p, commentCount: p.commentCount + d }))} />
        </div>
      )}

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Report</DialogTitle></DialogHeader>
          <div className="p-4">
            <p className="mb-3 font-semibold">Please select a problem</p>
            {REPORT_REASONS.map((r) => (
              <button
                key={r}
                onClick={async () => {
                  await api(`/api/posts/${post.id}/action`, "POST", { action: "report", reason: r });
                  setReportOpen(false);
                  setHidden(true);
                  toast.success("Thanks for reporting. We'll review this post.");
                }}
                className="block w-full rounded-xl p-3 text-left font-medium transition hover:bg-secondary"
              >
                {r}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}
