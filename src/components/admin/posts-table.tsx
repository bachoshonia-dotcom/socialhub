"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExternalLink, Flag, Heart, MessageCircle, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { SafeImg } from "@/components/shared/safe-img";
import { api, timeAgo } from "@/lib/utils";
import { Confirm, LoadMore, SearchBox, useDebounced, usePaged } from "./shared";
import { Pill } from "./users-table";

type AdminPost = {
  id: string; content: string; mediaUrls: string[]; privacy: string; createdAt: string; likesCount: number; commentsCount: number;
  author: { id: string; name: string; avatarUrl: string | null }; group: { id: string; name: string } | null; _count: { reports: number };
};

export function PostsTable() {
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const list = usePaged<AdminPost>(`/api/admin/posts${dq ? `?q=${encodeURIComponent(dq)}` : ""}`);
  const [target, setTarget] = useState<AdminPost | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove(p: AdminPost) {
    setBusy(true);
    try {
      await api(`/api/admin/posts/${p.id}`, "DELETE");
      list.mutate((pages) => pages?.map((pg) => ({ ...pg, items: pg.items.filter((x) => x.id !== p.id) })), { revalidate: false });
      toast.success("Post removed");
      setTarget(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <SearchBox value={q} onChange={setQ} placeholder="Search post text" />
      <div className="space-y-2">
        {list.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        {list.items.map((p) => (
          <article key={p.id} className="card card-static flex gap-3 p-3 sm:p-4">
            {p.mediaUrls[0] && <SafeImg src={p.mediaUrls[0]} alt="" maxWidth={160} sizes="80px" className="h-20 w-20 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <Link href={`/profile/${p.author.id}`} className="flex items-center gap-2 font-semibold hover:underline"><UserAvatar user={p.author} className="h-6 w-6" />{p.author.name}</Link>
                {p.group && <span className="text-muted-foreground">in {p.group.name}</span>}
                <span className="text-xs text-muted-foreground">· {timeAgo(p.createdAt)} · {p.privacy}</span>
                {p._count.reports > 0 && <Pill tone="danger"><Flag className="h-3 w-3" />{p._count.reports} open report{p._count.reports > 1 ? "s" : ""}</Pill>}
              </div>
              <p className="mt-1 line-clamp-2 text-sm">{p.content || <span className="italic text-muted-foreground">Photo only</span>}</p>
              <div className="mt-1.5 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Heart className="h-3.5 w-3.5" />{p.likesCount}</span>
                <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" />{p.commentsCount}</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <Link href={`/post/${p.id}`} className="rounded-full p-2 text-muted-foreground transition hover:bg-secondary" aria-label="Open post"><ExternalLink className="h-4 w-4" /></Link>
              <button onClick={() => setTarget(p)} className="rounded-full p-2 text-rose-600 transition hover:bg-rose-500/10" aria-label="Remove post"><Trash2 className="h-4 w-4" /></button>
            </div>
          </article>
        ))}
        {!list.isLoading && !list.items.length && <EmptyState illustration="feed" title="No posts found" description={dq ? `No post mentions “${dq}”.` : "Nothing has been posted yet."} />}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={() => list.setSize(list.size + 1)} />
      <Confirm
        open={!!target}
        title="Remove this post?"
        body={<>The post by <b>{target?.author.name}</b>, its comments and reactions are deleted. Open reports on it are marked resolved. This can&apos;t be undone.</>}
        action="Remove post"
        busy={busy}
        onCancel={() => setTarget(null)}
        onConfirm={() => target && remove(target)}
      />
    </div>
  );
}
