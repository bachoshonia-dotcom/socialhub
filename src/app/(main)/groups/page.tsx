"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Compass, Newspaper, Plus, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { Feed } from "@/components/feed/feed";
import { GroupCard } from "@/components/groups/group-card";
import { CreateGroupDialog } from "@/components/groups/create-group-dialog";
import { cn } from "@/lib/utils";
import type { Group } from "@/types";

export default function GroupsPage() {
  return <Suspense fallback={<PageSpinner />}><Groups /></Suspense>;
}

function Groups() {
  const sp = useSearchParams();
  const router = useRouter();
  const tab = sp.get("tab") ?? "feed";
  const [createOpen, setCreateOpen] = useState(false);
  const { data: mine } = useSWR<Group[]>("/api/groups?tab=mine");
  const { data: discover, mutate } = useSWR<Group[]>(tab === "discover" || tab === "feed" ? "/api/groups?tab=discover" : null);
  useEffect(() => { if (sp.get("create")) setCreateOpen(true); }, [sp]);

  const nav = [
    { id: "feed", label: "Your feed", icon: Newspaper },
    { id: "discover", label: "Discover", icon: Compass },
    { id: "mine", label: "Your groups", icon: UsersRound },
  ];

  return (
    <div className="flex">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[340px] shrink-0 overflow-y-auto border-r bg-card p-3 md:block">
        <h1 className="mb-2 px-2 text-2xl font-bold">Groups</h1>
        {nav.map((n) => (
          <button key={n.id} onClick={() => router.push(`/groups?tab=${n.id}`)} className={cn("flex w-full items-center gap-3 rounded-lg p-2 font-semibold hover:bg-secondary", tab === n.id && "bg-secondary")}>
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", tab === n.id ? "bg-brand text-white" : "bg-secondary")}><n.icon className="h-5 w-5" /></span>{n.label}
          </button>
        ))}
        <Button variant="soft" className="my-3 w-full" onClick={() => setCreateOpen(true)}><Plus />Create new group</Button>
        <div className="h-px bg-border" />
        <h3 className="px-2 py-2 font-semibold">Groups you&apos;ve joined</h3>
        {mine?.map((g) => (
          <Link key={g.id} href={`/groups/${g.id}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary">
            <SafeImg src={g.coverUrl ?? ""} alt="" maxWidth={160} className="h-12 w-12 rounded-lg bg-secondary object-cover" />
            <span><span className="block font-semibold leading-tight">{g.name}</span><span className="text-xs text-muted-foreground">{g.membership?.role === "admin" ? "Admin" : "Member"}</span></span>
          </Link>
        ))}
      </aside>

      <main className="flex-1 p-4">
        <div className="mb-4 flex items-center gap-2 overflow-x-auto scrollbar-none md:hidden">
          {nav.map((n) => (
            <button key={n.id} onClick={() => router.push(`/groups?tab=${n.id}`)} className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold", tab === n.id ? "bg-brand-light text-brand dark:bg-brand/20" : "bg-secondary")}>{n.label}</button>
          ))}
          <Button size="sm" onClick={() => setCreateOpen(true)}><Plus />Create</Button>
        </div>

        {tab === "feed" && (
          <div className="mx-auto max-w-[680px] space-y-4">
            <h2 className="text-xl font-bold">Recent activity</h2>
            <FeedFromGroups groups={mine} />
          </div>
        )}
        {tab === "discover" && (
          <>
            <h2 className="mb-3 text-xl font-bold">Suggested for you</h2>
            {!discover ? <PageSpinner /> : discover.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{discover.map((g) => <GroupCard key={g.id} g={g} onChange={mutate} />)}</div>
            ) : <EmptyState illustration="done" title="You've joined every group!" />}
          </>
        )}
        {tab === "mine" && (
          <>
            <h2 className="mb-3 text-xl font-bold">All groups you&apos;ve joined ({mine?.length ?? 0})</h2>
            {!mine ? <PageSpinner /> : mine.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{mine.map((g) => <GroupCard key={g.id} g={g} />)}</div>
            ) : <EmptyState illustration="groups" title="No groups yet" description="Discover groups to join." />}
          </>
        )}
      </main>
      <CreateGroupDialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o && sp.get("create")) router.replace("/groups"); }} />
    </div>
  );
}

function FeedFromGroups({ groups }: { groups?: Group[] }) {
  if (!groups) return <PageSpinner />;
  if (!groups.length) return <EmptyState illustration="groups" title="Join groups to see their posts" description="Posts from your groups will show up here." />;
  return <Feed query="type=groups" emptyTitle="No posts in your groups yet" />;
}
