"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Gift, ShieldBan, UserCheck, UserPlus, Users, UsersRound, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { useBadges } from "@/hooks/use-badges";
import { api, cn, friendAction, type FriendAction } from "@/lib/utils";
import type { FriendUser } from "@/types";

const TABS = [
  { id: "home", label: "Home", icon: Users },
  { id: "received", label: "Friend requests", icon: UserPlus },
  { id: "sent", label: "Sent requests", icon: Send },
  { id: "suggestions", label: "Suggestions", icon: UsersRound },
  { id: "all", label: "All friends", icon: UserCheck },
  { id: "blocked", label: "Blocked", icon: ShieldBan },
];

export default function FriendsPage() {
  return <Suspense fallback={<PageSpinner />}><Friends /></Suspense>;
}

function Friends() {
  const sp = useSearchParams();
  const router = useRouter();
  const tab = sp.get("tab") ?? "home";
  const { badges } = useBadges();
  return (
    <div className="flex">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[340px] shrink-0 border-r bg-card p-3 md:block">
        <h1 className="mb-2 px-2 text-2xl font-bold">Friends</h1>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => router.push(`/friends?tab=${t.id}`)} className={cn("flex w-full items-center gap-3 rounded-lg p-2 font-semibold hover:bg-secondary", tab === t.id && "bg-secondary")}>
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", tab === t.id ? "bg-brand text-white" : "bg-secondary")}><t.icon className="h-5 w-5" /></span>
            <span className="flex-1 text-left">{t.label}</span>
            {t.id === "received" && badges.friendRequests > 0 && <span className="rounded-full bg-red-500 px-2 text-xs text-white">{badges.friendRequests}</span>}
          </button>
        ))}
      </aside>
      <main className="flex-1 space-y-6 p-4">
        <div className="flex gap-2 overflow-x-auto scrollbar-none md:hidden">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => router.push(`/friends?tab=${t.id}`)} className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold", tab === t.id ? "bg-brand-light text-brand dark:bg-brand/20" : "bg-secondary")}>{t.label}</button>
          ))}
        </div>
        {tab === "home" ? (
          <>
            <Section tab="received" title="Friend requests" limit={8} />
            <Section tab="suggestions" title="People you may know" limit={12} />
          </>
        ) : tab === "all" ? (
          <AllFriends />
        ) : (
          <Section tab={tab} title={TABS.find((t) => t.id === tab)?.label ?? ""} />
        )}
      </main>
    </div>
  );
}

function Section({ tab, title, limit }: { tab: string; title: string; limit?: number }) {
  const { data, mutate } = useSWR<FriendUser[]>(`/api/friends/list?tab=${tab}`);
  const { refresh } = useBadges();
  const [done, setDone] = useState<Record<string, string>>({});

  async function act(id: string, action: FriendAction, label: string) {
    try {
      await friendAction(action, id);
      setDone((d) => ({ ...d, [id]: label }));
      refresh();
      if (action === "unblock") mutate();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (!data) return <PageSpinner />;
  const items = limit ? data.slice(0, limit) : data;
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold">{title}</h2>
        {limit && data.length > limit && <Link href={`/friends?tab=${tab}`} className="text-brand hover:underline">See all</Link>}
      </div>
      {!items.length ? (
        <EmptyState
          illustration={tab === "suggestions" ? "search" : tab === "blocked" ? "done" : "friends"}
          title={tab === "received" ? "No new requests" : tab === "sent" ? "No sent requests" : tab === "blocked" ? "You haven't blocked anyone" : tab === "suggestions" ? "No suggestions right now" : "You don't have friends yet"}
          description={tab === "received" ? "When someone sends you a friend request, it'll appear here." : tab === "blocked" ? "People you block will be listed here." : tab === "suggestions" ? "Check back later for people you may know." : "Find people you know and start connecting."}
          action={(tab === "all" || tab === "home") ? <Button asChild><Link href="/friends?tab=suggestions">Find friends</Link></Button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {items.map((u) => (
            <div key={u.id} className="card overflow-hidden">
              <Link href={`/profile/${u.id}`}><SafeImg src={u.avatarUrl ?? ""} alt="" maxWidth={320} className="aspect-square w-full bg-secondary object-cover" /></Link>
              <div className="space-y-2 p-3">
                <Link href={`/profile/${u.id}`} className="block truncate font-semibold hover:underline">{u.name}</Link>
                <p className="h-5 text-sm text-muted-foreground">{u.mutualCount > 0 ? `${u.mutualCount} mutual friend${u.mutualCount > 1 ? "s" : ""}` : u.city ?? ""}</p>
                {done[u.id] ? (
                  <p className="rounded-lg bg-secondary py-2 text-center text-sm font-semibold text-muted-foreground">{done[u.id]}</p>
                ) : tab === "received" ? (
                  <>
                    <Button className="w-full" onClick={() => act(u.id, "accept", "Request accepted")}>Confirm</Button>
                    <Button variant="secondary" className="w-full" onClick={() => act(u.id, "decline", "Request removed")}>Delete</Button>
                  </>
                ) : tab === "sent" ? (
                  <Button variant="secondary" className="w-full" onClick={() => act(u.id, "cancel", "Request cancelled")}>Cancel request</Button>
                ) : tab === "blocked" ? (
                  <Button variant="secondary" className="w-full" onClick={() => act(u.id, "unblock", "Unblocked")}>Unblock</Button>
                ) : (
                  <>
                    <Button variant="soft" className="w-full" onClick={() => act(u.id, "add", "Request sent")}>Add friend</Button>
                    <Button variant="secondary" className="w-full" onClick={() => setDone((d) => ({ ...d, [u.id]: "Removed" }))}>Remove</Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function AllFriends() {
  const { data, mutate } = useSWR<FriendUser[]>("/api/friends/list?tab=all");
  const [q, setQ] = useState("");
  if (!data) return <PageSpinner />;
  const list = data.filter((f) => f.name?.toLowerCase().includes(q.toLowerCase()));
  const today = new Date();
  return (
    <section className="card mx-auto max-w-3xl p-4">
      <h2 className="text-xl font-bold">All friends <span className="font-normal text-muted-foreground">· {data.length}</span></h2>
      <Input className="my-3 rounded-full bg-secondary" placeholder="Search friends" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.map((f) => {
        const bday = f.birthday && new Date(f.birthday).getMonth() === today.getMonth() && new Date(f.birthday).getDate() === today.getDate();
        return (
          <div key={f.id} className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary">
            <Link href={`/profile/${f.id}`}><UserAvatar user={f} className="h-14 w-14" showOnline /></Link>
            <div className="flex-1">
              <Link href={`/profile/${f.id}`} className="font-semibold hover:underline">{f.name}</Link>
              <p className="text-sm text-muted-foreground">{bday ? <span className="text-pink-500"><Gift className="mr-1 inline h-4 w-4" />Birthday today!</span> : f.mutualCount ? `${f.mutualCount} mutual friends` : f.job ?? f.city}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={async () => { if (!confirm(`Unfriend ${f.name}?`)) return; await friendAction("unfriend", f.id); mutate(); toast.success("Friend removed"); }}>Unfriend</Button>
          </div>
        );
      })}
      {!list.length && <p className="p-6 text-center text-muted-foreground">No friends found</p>}
    </section>
  );
}
