"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { Check, ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { api, cn, timeAgo } from "@/lib/utils";
import { Confirm, LoadMore, usePaged } from "./shared";
import { Pill } from "./users-table";

type Report = {
  id: string; reason: string; status: "open" | "resolved" | "dismissed"; createdAt: string; resolvedAt: string | null; postExcerpt: string | null;
  user: { id: string; name: string; avatarUrl: string | null };
  resolvedBy: { id: string; name: string } | null;
  post: { id: string; content: string; author: { id: string; name: string; avatarUrl: string | null }; _count: { reports: number } } | null;
};
const STATUSES = ["open", "resolved", "dismissed", "all"] as const;

export function ReportsList() {
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("open");
  const list = usePaged<Report>(`/api/admin/reports?status=${status}`);
  const { mutate } = useSWRConfig();
  const [target, setTarget] = useState<Report | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const counts = list.first?.counts ?? {};

  async function act(r: Report, action: "dismiss" | "remove_post") {
    setBusy(r.id);
    try {
      await api(`/api/admin/reports/${r.id}`, "PATCH", { action });
      toast.success(action === "dismiss" ? "Report dismissed" : "Post removed and report resolved");
      setTarget(null);
      await list.mutate();
      mutate("/api/admin/reports?status=open"); // tab badge
      mutate("/api/admin/stats");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Report status">
        {STATUSES.map((s) => {
          const n = s === "all" ? Object.values(counts).reduce((a, b) => a + b, 0) : counts[s] ?? 0;
          return (
            <button key={s} role="radio" aria-checked={status === s} onClick={() => setStatus(s)}
              className={cn("rounded-full border px-3.5 py-1.5 text-sm font-semibold capitalize transition", status === s ? "border-transparent bg-foreground text-background" : "bg-card text-muted-foreground hover:bg-secondary")}>
              {s}{list.first && <span className="ml-1.5 tabular-nums opacity-70">{n}</span>}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {list.isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        {list.items.map((r) => (
          <article key={r.id} className="card card-static p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <UserAvatar user={r.user} className="h-7 w-7" />
              <span><Link href={`/profile/${r.user.id}`} className="font-semibold hover:underline">{r.user.name}</Link> reported a post</span>
              <span className="text-xs text-muted-foreground">· {timeAgo(r.createdAt)}</span>
              <span className="ml-auto">
                {r.status === "open" ? <Pill tone="warn">Open</Pill> : r.status === "resolved" ? <Pill tone="ok"><Check className="h-3 w-3" />Post removed</Pill> : <Pill>Dismissed</Pill>}
              </span>
            </div>
            <p className="mt-2 text-sm"><span className="text-muted-foreground">Reason:</span> <b>{r.reason}</b></p>

            <div className="mt-2 rounded-xl border bg-secondary/40 p-3 text-sm">
              {r.post ? (
                <>
                  <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <UserAvatar user={r.post.author} className="h-5 w-5" />
                    <Link href={`/profile/${r.post.author.id}`} className="font-semibold text-foreground hover:underline">{r.post.author.name}</Link>
                    {r.post._count.reports > 1 && <span>· {r.post._count.reports} open reports on this post</span>}
                  </div>
                  <p className="line-clamp-3">{r.post.content || <span className="italic text-muted-foreground">Photo only</span>}</p>
                </>
              ) : (
                <p className="text-muted-foreground"><span className="font-semibold">Post deleted.</span> {r.postExcerpt && <>Snapshot: “{r.postExcerpt}”</>}</p>
              )}
            </div>

            {r.status !== "open" && r.resolvedBy && (
              <p className="mt-2 text-xs text-muted-foreground">{r.status === "resolved" ? "Resolved" : "Dismissed"} by {r.resolvedBy.name}{r.resolvedAt && ` · ${timeAgo(r.resolvedAt)}`}</p>
            )}

            {r.status === "open" && (
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                {r.post && <Button asChild variant="ghost" size="sm"><Link href={`/post/${r.post.id}`}><ExternalLink />View post</Link></Button>}
                <Button variant="secondary" size="sm" disabled={busy === r.id} onClick={() => act(r, "dismiss")}><Check />Dismiss</Button>
                {r.post && <Button variant="destructive" size="sm" disabled={busy === r.id} onClick={() => setTarget(r)}><Trash2 />Remove post</Button>}
              </div>
            )}
          </article>
        ))}
        {!list.isLoading && !list.items.length && (
          <EmptyState illustration="done" title={status === "open" ? "No open reports" : "Nothing here"} description={status === "open" ? "The community is behaving. Nice." : `No ${status === "all" ? "" : status + " "}reports yet.`} />
        )}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={() => list.setSize(list.size + 1)} />
      <Confirm
        open={!!target}
        title="Remove the reported post?"
        body={<>The post by <b>{target?.post?.author.name}</b> is deleted and every open report on it is resolved. A text snapshot stays in the report history.</>}
        action="Remove post"
        busy={!!busy}
        onCancel={() => setTarget(null)}
        onConfirm={() => target && act(target, "remove_post")}
      />
    </div>
  );
}
