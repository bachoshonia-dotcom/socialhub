"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import useSWRInfinite from "swr/infinite";
import { useInView } from "react-intersection-observer";
import { Heart, MessageCircle, Share2, Volume2, VolumeX, Plus, MonitorPlay, X } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { CommentSection } from "@/components/feed/comment-section";
import { useUIStore } from "@/stores/ui-store";
import { api, cn, timeAgo } from "@/lib/utils";
import type { Post } from "@/types";

type Page = { items: Post[]; nextCursor: string | null };

export default function WatchPage() {
  const openComposer = useUIStore((s) => s.openComposer);
  const [muted, setMuted] = useState(true);
  const { data, size, setSize, isLoading, isValidating } = useSWRInfinite<Page>((i, prev: Page | null) =>
    prev && !prev.nextCursor ? null : `/api/posts?type=reels${prev?.nextCursor ? `&cursor=${prev.nextCursor}` : ""}`,
  );
  const reels = data?.flatMap((p) => p.items) ?? [];
  const hasMore = !!data?.[data.length - 1]?.nextCursor;
  const { ref, inView } = useInView();
  useEffect(() => { if (inView && hasMore && !isValidating) setSize(size + 1); }, [inView, hasMore, isValidating, size, setSize]);

  if (isLoading) return <PageSpinner />;
  return (
    <main className="relative bg-neutral-950">
      <button onClick={() => openComposer({ focus: "media" })} className="fixed right-4 top-[72px] z-20 flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/25">
        <Plus className="h-4 w-4" /> Create reel
      </button>
      {!reels.length ? (
        <div className="p-6"><EmptyState illustration="video" title="No videos yet" description="Upload a video to start the Watch feed." /></div>
      ) : (
        <div className="h-[calc(100dvh-3.5rem-3.5rem)] snap-y snap-mandatory overflow-y-scroll scrollbar-none md:h-[calc(100dvh-3.5rem)]">
          {reels.map((r) => <Reel key={r.id} post={r} muted={muted} setMuted={setMuted} />)}
          <div ref={ref} className="h-1" />
        </div>
      )}
    </main>
  );
}

function Reel({ post: initial, muted, setMuted }: { post: Post; muted: boolean; setMuted: (m: boolean) => void }) {
  const [post, setPost] = useState(initial);
  const [comments, setComments] = useState(false);
  const setSharingPost = useUIStore((s) => s.setSharingPost);
  const video = useRef<HTMLVideoElement>(null);
  const { ref, inView } = useInView({ threshold: 0.6 });

  useEffect(() => {
    if (!video.current) return;
    if (inView) video.current.play().catch(() => {});
    else video.current.pause();
  }, [inView]);

  async function like() {
    const liked = !!post.myReaction;
    setPost({ ...post, myReaction: liked ? null : "LOVE", reactionTotal: post.reactionTotal + (liked ? -1 : 1) });
    await api(`/api/posts/${post.id}/like`, liked ? "DELETE" : "POST", liked ? undefined : { reactionType: "LOVE" });
  }

  return (
    <section ref={ref} className="relative flex h-full snap-start items-center justify-center">
      <div className="relative h-full w-full max-w-[min(100%,calc((100dvh-3.5rem)*9/16))] overflow-hidden bg-black md:my-4 md:h-[calc(100%-2rem)] md:rounded-2xl">
        <video
          ref={video}
          src={post.video ?? ""}
          loop
          playsInline
          muted={muted}
          onClick={(e) => (e.currentTarget.paused ? e.currentTarget.play() : e.currentTarget.pause())}
          className="h-full w-full object-cover"
        />
        <button onClick={() => setMuted(!muted)} className="absolute right-3 top-3 rounded-full bg-black/40 p-2 text-white">{muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pr-16 text-white">
          <Link href={`/profile/${post.author.id}`} className="flex items-center gap-2 font-semibold">
            <UserAvatar user={post.author} className="h-9 w-9" />{post.author.name}
            <span className="text-xs font-normal text-white/70">· {timeAgo(post.createdAt)}</span>
          </Link>
          {post.content && <p className="mt-2 text-sm">{post.content}</p>}
        </div>
        <div className="absolute bottom-6 right-3 flex flex-col items-center gap-5 text-white">
          <button onClick={like} className="flex flex-col items-center text-xs"><Heart className={cn("h-8 w-8", post.myReaction && "fill-red-500 text-red-500")} />{post.reactionTotal}</button>
          <button onClick={() => setComments(true)} className="flex flex-col items-center text-xs"><MessageCircle className="h-8 w-8" />{post.commentCount}</button>
          <button onClick={() => setSharingPost(post)} className="flex flex-col items-center text-xs"><Share2 className="h-8 w-8" />{post.shareCount}</button>
        </div>
        {comments && (
          <div className="absolute inset-x-0 bottom-0 max-h-[65%] overflow-y-auto rounded-t-2xl bg-card pt-3 text-card-foreground">
            <div className="flex items-center justify-between px-4 pb-2"><h3 className="font-bold">Comments</h3><button onClick={() => setComments(false)}><X className="h-5 w-5" /></button></div>
            <CommentSection postId={post.id} postAuthorId={post.userId} onCountChange={(d) => setPost((p) => ({ ...p, commentCount: p.commentCount + d }))} />
          </div>
        )}
      </div>
    </section>
  );
}
