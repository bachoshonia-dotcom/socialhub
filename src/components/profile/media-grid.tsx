"use client";
import { SafeImg } from "@/components/shared/safe-img";
import Link from "next/link";
import useSWRInfinite from "swr/infinite";
import { ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import type { Post } from "@/types";

type Page = { items: Post[]; nextCursor: string | null };

/** Grid of all photos or videos a user posted. */
export function MediaGrid({ userId, type }: { userId: string; type: "photos" | "videos" }) {
  const { data, size, setSize, isLoading } = useSWRInfinite<Page>((i, prev: Page | null) =>
    prev && !prev.nextCursor ? null : `/api/posts?userId=${userId}&type=${type}${prev?.nextCursor ? `&cursor=${prev.nextCursor}` : ""}`,
  );
  if (isLoading) return <PageSpinner />;
  const posts = data?.flatMap((p) => p.items) ?? [];
  const hasMore = !!data?.[data.length - 1]?.nextCursor;
  const items = type === "photos" ? posts.flatMap((p) => p.images.map((src) => ({ src, id: p.id }))) : posts.filter((p) => p.video).map((p) => ({ src: p.video!, id: p.id }));
  if (!items.length) return <EmptyState illustration={type === "videos" ? "video" : "photos"} title={`No ${type} yet`} description={type === "videos" ? "Videos shared in posts will appear here." : "Photos shared in posts will appear here."} />;
  return (
    <div className="card p-4">
      <h2 className="mb-3 text-xl font-bold capitalize">{type}</h2>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:grid-cols-5">
        {items.map((m, i) => (
          <Link key={m.src + i} href={`/post/${m.id}`} className="aspect-square overflow-hidden rounded-lg bg-secondary">
            {type === "photos" ? <SafeImg src={m.src} alt="" maxWidth={480} className="h-full w-full object-cover transition hover:scale-105" /> : <video src={m.src} className="h-full w-full object-cover" muted preload="metadata" />}
          </Link>
        ))}
      </div>
      {hasMore && <Button variant="secondary" className="mt-3 w-full" onClick={() => setSize(size + 1)}>Load more</Button>}
    </div>
  );
}
