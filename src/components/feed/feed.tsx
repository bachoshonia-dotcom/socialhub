"use client";
import { useEffect } from "react";
import useSWRInfinite from "swr/infinite";
import { useInView } from "react-intersection-observer";
import { m, AnimatePresence } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useLiveStore, type NewPostEvent } from "@/stores/live-store";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import type { IllustrationKind } from "@/components/shared/illustrations";
import { useUIStore } from "@/stores/ui-store";
import type { Post } from "@/types";
import { PostCard } from "./post-card";

type Page = { items: Post[]; nextCursor: string | null };

/** Placeholder shaped exactly like a PostCard, with a shimmer sweep. */
export function PostSkeleton({ withImage = true }: { withImage?: boolean }) {
  return (
    <div className="card card-static overflow-hidden pb-3" aria-hidden>
      <div className="flex items-center gap-3 px-5 pt-5">
        <Skeleton className="h-11 w-11 rounded-full" />
        <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-40 rounded-full" /><Skeleton className="h-3 w-24 rounded-full" /></div>
      </div>
      <div className="space-y-2 px-5 pb-4 pt-4"><Skeleton className="h-3.5 w-11/12 rounded-full" /><Skeleton className="h-3.5 w-2/3 rounded-full" /></div>
      {withImage && <div className="px-3"><Skeleton className="aspect-[4/3] w-full rounded-2xl" /></div>}
      <div className="mx-3 mt-3 flex gap-2 border-t border-border/60 pt-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-9 flex-1 rounded-full" />)}
      </div>
    </div>
  );
}

/** Infinite-scroll feed. `query` is appended to /api/posts (e.g. "groupId=…", "type=saved"). */
export function Feed({
  query = "", emptyTitle = "No posts yet", emptyText, emptyIllustration = "feed", emptyAction,
}: { query?: string; emptyTitle?: string; emptyText?: string; emptyIllustration?: IllustrationKind; emptyAction?: React.ReactNode }) {
  const feedVersion = useUIStore((s) => s.feedVersion);
  const getKey = (i: number, prev: Page | null) => {
    if (prev && !prev.nextCursor) return null;
    const cursor = prev?.nextCursor ? `&cursor=${prev.nextCursor}` : "";
    return `/api/posts?${query}${cursor}`;
  };
  const { data, size, setSize, isLoading, isValidating, mutate, error } = useSWRInfinite<Page>(getKey, { revalidateFirstPage: false });
  const { ref, inView } = useInView({ rootMargin: "600px" });
  const hasMore = data ? !!data[data.length - 1]?.nextCursor : true;

  useEffect(() => { if (feedVersion) mutate(); }, [feedVersion, mutate]);

  // live updates: which realtime "feed:new" events belong in this feed?
  const groupId = new URLSearchParams(query).get("groupId");
  const isHome = query === "";
  const matches = (e: NewPostEvent) => (isHome ? true : !!groupId && e.groupId === groupId);
  const fresh = useLiveStore((s) => s.newPosts).filter(matches);
  const clearNewPosts = useLiveStore((s) => s.clearNewPosts);
  async function showNewPosts() {
    clearNewPosts(matches);
    window.scrollTo({ top: 0, behavior: "smooth" });
    await setSize(1);
    await mutate();
  }
  useEffect(() => { if (inView && hasMore && !isValidating) setSize(size + 1); }, [inView, hasMore, isValidating, size, setSize]);

  const posts = data?.flatMap((p) => p.items) ?? [];
  const remove = (id: string) => mutate(data?.map((p) => ({ ...p, items: p.items.filter((x) => x.id !== id) })), { revalidate: false });

  if (error) return <EmptyState illustration="error" title="Couldn't load posts" description={(error as Error).message} action={<Button variant="secondary" onClick={() => mutate()}>Try again</Button>} />;
  if (isLoading) return <div className="space-y-4"><PostSkeleton /><PostSkeleton withImage={false} /><PostSkeleton /></div>;
  if (!posts.length) return <EmptyState illustration={emptyIllustration} title={emptyTitle} description={emptyText} action={emptyAction} />;

  return (
    <div className="space-y-4">
      <AnimatePresence>{fresh.length > 0 && <NewPostsPill key="pill" events={fresh} onClick={showNewPosts} />}</AnimatePresence>
      {posts.map((p, i) => (
        <m.div
          key={`${p.id}-${p.updatedAt}`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: Math.min(i % 10, 4) * 0.05 }}
        >
          <PostCard post={p} onRemove={remove} />
        </m.div>
      ))}
      <div ref={ref} className="pb-4">
        {hasMore ? <PostSkeleton withImage={false} /> : (
          <p className="mx-auto flex w-fit items-center gap-2 rounded-full bg-card px-4 py-2 text-sm font-medium text-muted-foreground shadow-soft">✨ You&apos;re all caught up</p>
        )}
      </div>
    </div>
  );
}

/** Facebook-style "New posts" pill: floats at the top of the feed, shows who posted. */
function NewPostsPill({ events, onClick }: { events: NewPostEvent[]; onClick: () => void }) {
  const authors = events.map((e) => e.author).filter((a, i, all) => all.findIndex((b) => b.id === a.id) === i).slice(0, 3);
  return (
    <m.div
      initial={{ opacity: 0, y: -16, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 420, damping: 26 }}
      className="pointer-events-none sticky top-[4.5rem] z-30 flex justify-center"
    >
      <m.button
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.95 }}
        onClick={onClick}
        className="pointer-events-auto flex items-center gap-2 rounded-full bg-brand-gradient py-1.5 pl-2 pr-4 text-sm font-semibold text-white shadow-glow"
      >
        <span className="flex -space-x-2">
          {authors.map((a) => <UserAvatar key={a.id} user={a} className="h-6 w-6 border-2 border-white/80" />)}
        </span>
        <ArrowUp className="h-4 w-4" />
        {events.length === 1 ? "New post" : `${events.length} new posts`}
      </m.button>
    </m.div>
  );
}
