"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Flag, Globe, Lock, Newspaper, Search, Users, UsersRound, LayoutGrid } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { PostCard } from "@/components/feed/post-card";
import { FriendButton } from "@/components/profile/friend-button";
import { api, cn } from "@/lib/utils";
import type { Post } from "@/types";

type Results = {
  people: { id: string; name: string; avatarUrl: string | null; city: string | null; job: string | null; isFriend: boolean; isMe: boolean }[];
  posts: Post[];
  groups: { id: string; name: string; description: string; privacy: string; coverUrl: string | null; memberCount: number; membership: { status: string } | null }[];
  pages: { id: string; name: string; category: string; avatarUrl: string | null; followerCount: number; following: boolean }[];
};

const FILTERS = [
  { id: "all", label: "All", icon: LayoutGrid },
  { id: "posts", label: "Posts", icon: Newspaper },
  { id: "people", label: "People", icon: Users },
  { id: "groups", label: "Groups", icon: UsersRound },
  { id: "pages", label: "Pages", icon: Flag },
];

export default function SearchPage() {
  return <Suspense fallback={<PageSpinner />}><SearchResults /></Suspense>;
}

function SearchResults() {
  const sp = useSearchParams();
  const router = useRouter();
  const q = sp.get("q") ?? "";
  const type = sp.get("type") ?? "all";
  const city = sp.get("city") ?? "";
  const [cityInput, setCityInput] = useState(city);
  const { data, isLoading } = useSWR<Results>(q ? `/api/search?q=${encodeURIComponent(q)}&type=${type}&city=${encodeURIComponent(city)}` : null);
  const go = (t: string, c = city) => router.push(`/search?q=${encodeURIComponent(q)}&type=${t}${c ? `&city=${encodeURIComponent(c)}` : ""}`);

  const total = data ? data.people.length + data.posts.length + data.groups.length + data.pages.length : 0;

  return (
    <div className="flex">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[340px] shrink-0 border-r bg-card p-3 md:block">
        <p className="px-2 text-sm text-muted-foreground">Search results for</p>
        <h1 className="mb-3 truncate px-2 text-2xl font-bold">{q}</h1>
        <div className="h-px bg-border" />
        <h3 className="px-2 py-2 font-semibold">Filters</h3>
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => go(f.id)} className={cn("flex w-full items-center gap-3 rounded-lg p-2 font-semibold hover:bg-secondary", type === f.id && "bg-secondary")}>
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", type === f.id ? "bg-brand text-white" : "bg-secondary")}><f.icon className="h-5 w-5" /></span>{f.label}
          </button>
        ))}
        {type === "people" && (
          <form className="mt-3 space-y-2 px-2" onSubmit={(e) => { e.preventDefault(); go("people", cityInput); }}>
            <label className="text-sm font-semibold">City</label>
            <Input placeholder="e.g. Tbilisi" value={cityInput} onChange={(e) => setCityInput(e.target.value)} />
            <Button size="sm" className="w-full">Apply</Button>
          </form>
        )}
      </aside>

      <main className="mx-auto w-full max-w-[680px] space-y-4 px-0 py-4 sm:px-4">
        <div className="flex gap-2 overflow-x-auto px-3 scrollbar-none md:hidden">
          {FILTERS.map((f) => <button key={f.id} onClick={() => go(f.id)} className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold", type === f.id ? "bg-brand-light text-brand dark:bg-brand/20" : "bg-secondary")}>{f.label}</button>)}
        </div>
        {!q ? <EmptyState illustration="search" title="Search SocialHub" description="Find people, posts, groups and pages." />
          : isLoading ? <PageSpinner />
          : total === 0 ? <EmptyState illustration="search" title="We didn't find any results" description="Make sure everything is spelled correctly or try different keywords." />
          : (
            <>
              {!!data?.people.length && (
                <section className="card p-4">
                  <h2 className="mb-2 text-xl font-bold">People</h2>
                  {data.people.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary">
                      <Link href={`/profile/${p.id}`}><UserAvatar user={p} className="h-14 w-14" /></Link>
                      <div className="min-w-0 flex-1">
                        <Link href={`/profile/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
                        <p className="truncate text-sm text-muted-foreground">{[p.isFriend && "Friend", p.job, p.city && `Lives in ${p.city}`].filter(Boolean).join(" · ")}</p>
                      </div>
                      {!p.isMe && !p.isFriend && <FriendButton userId={p.id} status="NONE" size="sm" />}
                    </div>
                  ))}
                  {type === "all" && <Button variant="secondary" className="mt-2 w-full" onClick={() => go("people")}>See all</Button>}
                </section>
              )}
              {!!data?.groups.length && (
                <section className="card p-4">
                  <h2 className="mb-2 text-xl font-bold">Groups</h2>
                  {data.groups.map((g) => (
                    <div key={g.id} className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary">
                      <Link href={`/groups/${g.id}`}><SafeImg src={g.coverUrl ?? ""} alt="" maxWidth={160} className="h-14 w-14 rounded-xl bg-secondary object-cover" /></Link>
                      <div className="min-w-0 flex-1">
                        <Link href={`/groups/${g.id}`} className="font-semibold hover:underline">{g.name}</Link>
                        <p className="flex items-center gap-1 text-sm text-muted-foreground">{g.privacy === "public" ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}{g.privacy === "public" ? "Public" : "Private"} · {g.memberCount} members</p>
                      </div>
                      {!g.membership && <JoinGroup id={g.id} />}
                    </div>
                  ))}
                </section>
              )}
              {!!data?.pages.length && (
                <section className="card p-4">
                  <h2 className="mb-2 text-xl font-bold">Pages</h2>
                  {data.pages.map((p) => (
                    <Link key={p.id} href={`/pages/${p.id}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary">
                      <UserAvatar user={{ name: p.name, avatarUrl: p.avatarUrl || null }} className="h-14 w-14" />
                      <div><p className="font-semibold">{p.name}</p><p className="text-sm text-muted-foreground">{p.category} · {p.followerCount} followers</p></div>
                    </Link>
                  ))}
                </section>
              )}
              {!!data?.posts.length && (
                <section className="space-y-4">
                  <h2 className="px-3 text-xl font-bold sm:px-0">Posts</h2>
                  {data.posts.map((p) => <PostCard key={p.id} post={p} />)}
                </section>
              )}
            </>
          )}
      </main>
    </div>
  );
}

function JoinGroup({ id }: { id: string }) {
  const [state, setState] = useState<string | null>(null);
  return state ? <Button size="sm" variant="secondary" disabled>{state === "pending" ? "Requested" : "Joined"}</Button> : (
    <Button size="sm" variant="soft" onClick={async () => { const r = await api<{ status: string }>(`/api/groups/${id}/membership`, "POST", { action: "join" }); setState(r.status); toast.success("Done"); }}>Join</Button>
  );
}
