"use client";
import Link from "next/link";
import useSWR from "swr";
import { Users } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { useMe } from "@/hooks/use-me";
import { FriendButton } from "./friend-button";

type F = { id: string; name: string | null; avatarUrl: string | null; city: string | null; job: string | null; mutualCount: number; isFriend: boolean };

export function FriendsGrid({ userId }: { userId: string }) {
  const { data } = useSWR<F[]>(`/api/users/${userId}/friends`);
  const { me } = useMe();
  if (!data) return <PageSpinner />;
  if (!data.length) return <EmptyState illustration="friends" title="No friends yet" description="When friend requests are accepted, they'll show up here." />;
  return (
    <div className="card p-4">
      <h2 className="mb-3 text-xl font-bold">Friends <span className="font-normal text-muted-foreground">· {data.length}</span></h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {data.map((f) => (
          <div key={f.id} className="flex items-center gap-3 rounded-xl border p-3">
            <Link href={`/profile/${f.id}`}><UserAvatar user={f} className="h-20 w-20 rounded-xl" /></Link>
            <div className="min-w-0 flex-1">
              <Link href={`/profile/${f.id}`} className="font-semibold hover:underline">{f.name}</Link>
              {f.mutualCount > 0 && f.id !== me?.id && <p className="text-sm text-muted-foreground">{f.mutualCount} mutual friends</p>}
              {f.job && <p className="truncate text-sm text-muted-foreground">{f.job}</p>}
            </div>
            {f.id !== me?.id && !f.isFriend && <FriendButton userId={f.id} status="NONE" size="sm" />}
          </div>
        ))}
      </div>
    </div>
  );
}
