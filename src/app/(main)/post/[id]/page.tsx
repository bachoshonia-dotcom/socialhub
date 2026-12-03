"use client";
import useSWR from "swr";
import { FileX } from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { PostSkeleton } from "@/components/feed/feed";
import { EmptyState } from "@/components/shared/empty-state";
import type { Post } from "@/types";

export default function PostPage({ params }: { params: { id: string } }) {
  const { data, error } = useSWR<Post>(`/api/posts/${params.id}`);
  return (
    <main className="mx-auto max-w-[680px] px-0 py-4 sm:px-4">
      {error ? <EmptyState illustration="error" title="This content isn't available" description="The post may have been deleted or you don't have permission to see it." />
        : data ? <PostCard post={data} /> : <PostSkeleton />}
    </main>
  );
}
