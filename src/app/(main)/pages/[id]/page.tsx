"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Flag, Info, Rss, ThumbsUp, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { Feed } from "@/components/feed/feed";
import { CreatePostBox } from "@/components/feed/create-post-box";
import { api, cn } from "@/lib/utils";
import type { UserLite } from "@/types";

type PageDetail = { id: string; name: string; category: string; description: string; avatarUrl: string | null; coverUrl: string | null; owner: UserLite; followerCount: number; likeCount: number; following: boolean; liked: boolean; isOwner: boolean };

export default function PageDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { data: p, mutate, error } = useSWR<PageDetail>(`/api/pages/${params.id}`);
  if (error) return <main className="mx-auto max-w-xl p-4"><EmptyState illustration="error" title="Page not found" /></main>;
  if (!p) return <PageSpinner />;

  async function toggle(action: "follow" | "like") {
    await api(`/api/pages/${params.id}`, "POST", { action });
    mutate();
  }
  async function remove() {
    if (!confirm("Delete this page?")) return;
    await api(`/api/pages/${params.id}`, "DELETE");
    toast.success("Page deleted");
    router.push("/pages");
  }

  return (
    <main>
      <section className="bg-card shadow-sm">
        <div className="mx-auto max-w-[1100px]">
          <div className="h-[180px] overflow-hidden bg-gradient-to-r from-orange-400/60 to-pink-500/60 sm:h-[320px] md:rounded-b-2xl">{p.coverUrl && <SafeImg src={p.coverUrl} alt="" priority maxWidth={1440} className="h-full w-full object-cover" />}</div>
          <div className="flex flex-col items-center gap-4 px-4 pb-4 md:flex-row md:items-end md:px-8">
            <UserAvatar user={{ name: p.name, avatarUrl: p.avatarUrl || null }} className="-mt-16 h-36 w-36 border-4 border-card text-4xl" />
            <div className="flex-1 text-center md:text-left">
              <h1 className="text-3xl font-bold">{p.name}</h1>
              <p className="font-semibold text-muted-foreground">{p.likeCount} likes · {p.followerCount} followers</p>
            </div>
            <div className="flex gap-2">
              {p.isOwner ? (
                <Button variant="secondary" onClick={remove}><Trash2 />Delete Page</Button>
              ) : (
                <>
                  <Button variant={p.liked ? "soft" : "secondary"} onClick={() => toggle("like")}><ThumbsUp className={cn(p.liked && "fill-current")} />{p.liked ? "Liked" : "Like"}</Button>
                  <Button variant={p.following ? "secondary" : "default"} onClick={() => toggle("follow")}><Rss />{p.following ? "Following" : "Follow"}</Button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1100px] gap-4 px-0 py-4 sm:px-4 lg:grid-cols-[2fr_3fr]">
        <div className="card h-fit space-y-3 p-4 lg:sticky lg:top-[72px]">
          <h2 className="text-xl font-bold">Intro</h2>
          {p.description && <p className="text-[15px]">{p.description}</p>}
          <p className="flex items-center gap-3"><Info className="h-5 w-5 text-muted-foreground" /><span><b>Page</b> · {p.category}</span></p>
          <p className="flex items-center gap-3"><Users className="h-5 w-5 text-muted-foreground" />Managed by <b>{p.owner.name}</b></p>
        </div>
        <div className="space-y-4">
          {p.isOwner && <CreatePostBox options={{ pageId: p.id }} placeholder={`Create a post as ${p.name}…`} />}
          <Feed query={`pageId=${p.id}`} emptyTitle="No posts yet" />
        </div>
      </div>
    </main>
  );
}
