"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { format } from "date-fns";
import { Check, Crown, Globe, Lock, LogOut, MoreHorizontal, Settings, Shield, Trash2, UserMinus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { ImagePicker } from "@/components/shared/image-picker";
import { Feed } from "@/components/feed/feed";
import { CreatePostBox } from "@/components/feed/create-post-box";
import { useMe } from "@/hooks/use-me";
import { api, cn } from "@/lib/utils";
import type { UserLite } from "@/types";

type GroupDetail = {
  id: string; name: string; description: string; privacy: "public" | "private"; coverUrl: string | null; createdAt: string;
  owner: UserLite; memberCount: number; postCount: number; membersPreview: UserLite[];
  membership: { role: string; status: string } | null; pendingCount: number;
};
type Member = UserLite & { role: string; status: string; joinedAt: string; city: string | null; job: string | null };

export default function GroupPage({ params }: { params: { id: string } }) {
  return <Suspense fallback={<PageSpinner />}><Group id={params.id} /></Suspense>;
}

function Group({ id }: { id: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const rawTab = sp.get("tab") ?? "discussion";
  const { data: g, mutate, error } = useSWR<GroupDetail>(`/api/groups/${id}`);
  if (error) return <main className="mx-auto max-w-xl p-4"><EmptyState illustration="error" title="Group not found" /></main>;
  if (!g) return <PageSpinner />;

  const isMember = g.membership?.status === "active";
  const isAdmin = isMember && g.membership?.role === "admin";
  const canSee = g.privacy === "public" || isMember;
  const tabs = ["discussion", "about", "members", ...(isAdmin ? ["admin"] : [])];
  const tab = tabs.includes(rawTab) ? rawTab : "discussion";

  async function membership(action: string) {
    try {
      const r = await api<{ status?: string }>(`/api/groups/${id}/membership`, "POST", { action });
      toast.success(action === "join" ? (r.status === "pending" ? "Request sent" : "Welcome to the group!") : "You left the group");
      mutate();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <main>
      <section className="bg-card shadow-sm">
        <div className="mx-auto max-w-[1100px]">
          <div className="h-[180px] overflow-hidden bg-gradient-to-r from-brand/60 to-teal-400/60 sm:h-[320px] md:rounded-b-2xl">
            {g.coverUrl && <SafeImg src={g.coverUrl} alt="" priority maxWidth={1440} className="h-full w-full object-cover" />}
          </div>
          <div className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-end md:px-8">
            <div className="flex-1">
              <h1 className="text-3xl font-bold">{g.name}</h1>
              <p className="mt-1 flex items-center gap-1 font-medium text-muted-foreground">
                {g.privacy === "public" ? <Globe className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                {g.privacy === "public" ? "Public" : "Private"} group · <b className="text-foreground">{g.memberCount}</b> members
              </p>
              <div className="mt-2 flex -space-x-2">{g.membersPreview.map((m) => <UserAvatar key={m.id} user={m} className="h-8 w-8 border-2 border-card" />)}</div>
            </div>
            <div className="flex gap-2">
              {isMember ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="secondary"><Check />Joined</Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => { if (confirm("Leave this group?")) membership("leave"); }}><LogOut />Leave group</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : g.membership?.status === "pending" ? (
                <Button variant="secondary" onClick={() => membership("leave")}><X />Cancel request</Button>
              ) : (
                <Button onClick={() => membership("join")}><Users />Join group</Button>
              )}
            </div>
          </div>
          <nav className="mx-4 flex gap-1 overflow-x-auto border-t py-1 scrollbar-none md:mx-8">
            {tabs.map((t) => (
              <button key={t} onClick={() => router.replace(`/groups/${id}?tab=${t}`, { scroll: false })} className={cn("relative whitespace-nowrap rounded-lg px-4 py-3 font-semibold capitalize", tab === t ? "text-brand" : "text-muted-foreground hover:bg-secondary")}>
                {t}{t === "admin" && g.pendingCount > 0 && <span className="ml-1 rounded-full bg-red-500 px-1.5 text-xs text-white">{g.pendingCount}</span>}
                {tab === t && <span className="absolute inset-x-1 -bottom-1 h-[3px] rounded-t bg-brand" />}
              </button>
            ))}
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-[1100px] px-0 py-4 sm:px-4">
        {tab === "discussion" && (
          canSee ? (
            <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
              <div className="space-y-4">
                {isMember && <CreatePostBox options={{ groupId: id, onCreated: () => mutate() }} placeholder="Write something…" />}
                <Feed query={`groupId=${id}`} emptyTitle="No posts yet" emptyText={isMember ? "Be the first to post!" : "Join to start the conversation."} />
              </div>
              <div className="order-first lg:order-none"><AboutBox g={g} /></div>
            </div>
          ) : (
            <EmptyState illustration="locked" title="This group is private" description="Join this group to view or participate in discussions." action={!g.membership && <Button onClick={() => membership("join")}>Join group</Button>} />
          )
        )}
        {tab === "about" && <div className="mx-auto max-w-2xl"><AboutBox g={g} full /></div>}
        {tab === "members" && <Members id={id} isAdmin={isAdmin} onChange={() => mutate()} />}
        {tab === "admin" && isAdmin && <AdminPanel g={g} onChange={() => mutate()} />}
      </div>
    </main>
  );
}

function AboutBox({ g, full }: { g: GroupDetail; full?: boolean }) {
  return (
    <div className="card space-y-3 p-4 lg:sticky lg:top-[72px]">
      <h2 className="text-xl font-bold">About this group</h2>
      {g.description && <p className="whitespace-pre-wrap text-[15px]">{g.description}</p>}
      <p className="flex gap-3"><span className="mt-0.5">{g.privacy === "public" ? <Globe className="h-5 w-5" /> : <Lock className="h-5 w-5" />}</span>
        <span><b>{g.privacy === "public" ? "Public" : "Private"}</b><br /><span className="text-sm text-muted-foreground">{g.privacy === "public" ? "Anyone can see who's in the group and what they post." : "Only members can see who's in the group and what they post."}</span></span>
      </p>
      {full && (
        <>
          <p className="flex items-center gap-3"><Users className="h-5 w-5" /> {g.memberCount} members · {g.postCount} posts</p>
          <p className="flex items-center gap-3"><Crown className="h-5 w-5" /> Created by <Link href={`/profile/${g.owner.id}`} className="font-semibold hover:underline">{g.owner.name}</Link> on {format(new Date(g.createdAt), "MMMM d, yyyy")}</p>
        </>
      )}
    </div>
  );
}

function Members({ id, isAdmin, onChange }: { id: string; isAdmin: boolean; onChange: () => void }) {
  const { me } = useMe();
  const { data, mutate } = useSWR<Member[]>(`/api/groups/${id}/members`);
  const [q, setQ] = useState("");
  async function act(userId: string, action: string, msg: string) {
    try { await api(`/api/groups/${id}/membership`, "POST", { action, userId }); toast.success(msg); mutate(); onChange(); } catch (e) { toast.error((e as Error).message); }
  }
  if (!data) return <PageSpinner />;
  const admins = data.filter((m) => m.role === "admin");
  const list = data.filter((m) => m.name?.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="card mx-auto max-w-3xl p-4">
      <h2 className="text-xl font-bold">Members <span className="font-normal text-muted-foreground">· {data.length}</span></h2>
      <Input className="my-3 rounded-full bg-secondary" placeholder="Find a member" value={q} onChange={(e) => setQ(e.target.value)} />
      <h3 className="mb-1 font-semibold">Admins</h3>
      <p className="mb-2 text-sm text-muted-foreground">{admins.map((a) => a.name).join(", ")}</p>
      <div className="h-px bg-border" />
      {list.map((m) => (
        <div key={m.id} className="flex items-center gap-3 rounded-lg p-2 hover:bg-secondary">
          <Link href={`/profile/${m.id}`}><UserAvatar user={m} className="h-12 w-12" showOnline /></Link>
          <div className="flex-1">
            <Link href={`/profile/${m.id}`} className="font-semibold hover:underline">{m.name}</Link>
            <p className="flex items-center gap-1 text-sm text-muted-foreground">{m.role === "admin" && <><Shield className="h-3.5 w-3.5 text-brand" /> Admin ·</>} Joined {format(new Date(m.joinedAt), "MMM yyyy")}</p>
          </div>
          {isAdmin && m.id !== me?.id && (
            <DropdownMenu>
              <DropdownMenuTrigger className="rounded-full p-2 hover:bg-accent"><MoreHorizontal className="h-5 w-5" /></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {m.role === "admin"
                  ? <DropdownMenuItem onSelect={() => act(m.id, "demote", "Admin removed")}><Shield />Remove as admin</DropdownMenuItem>
                  : <DropdownMenuItem onSelect={() => act(m.id, "promote", `${m.name} is now an admin`)}><Crown />Make admin</DropdownMenuItem>}
                <DropdownMenuItem className="text-destructive" onSelect={() => act(m.id, "remove", "Member removed")}><UserMinus />Remove from group</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      ))}
    </div>
  );
}

function AdminPanel({ g, onChange }: { g: GroupDetail; onChange: () => void }) {
  const router = useRouter();
  const { data: pending, mutate } = useSWR<Member[]>(`/api/groups/${g.id}/members?status=PENDING`);
  const [form, setForm] = useState({ name: g.name, description: g.description, privacy: g.privacy, coverUrl: g.coverUrl ?? "" });
  useEffect(() => setForm({ name: g.name, description: g.description, privacy: g.privacy, coverUrl: g.coverUrl ?? "" }), [g]);

  async function act(userId: string, action: "approve" | "reject") {
    await api(`/api/groups/${g.id}/membership`, "POST", { action, userId });
    toast.success(action === "approve" ? "Request approved" : "Request declined");
    mutate();
    onChange();
  }
  async function save() {
    try { await api(`/api/groups/${g.id}`, "PATCH", form); toast.success("Group updated"); onChange(); } catch (e) { toast.error((e as Error).message); }
  }
  async function remove() {
    if (!confirm(`Delete "${g.name}"? All posts will be removed. This can't be undone.`)) return;
    await api(`/api/groups/${g.id}`, "DELETE");
    toast.success("Group deleted");
    router.push("/groups");
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2">
      <div className="card p-4">
        <h2 className="mb-3 text-xl font-bold">Member requests</h2>
        {!pending ? <PageSpinner /> : pending.length === 0 ? <p className="text-sm text-muted-foreground">No pending requests</p> : pending.map((m) => (
          <div key={m.id} className="flex items-center gap-3 py-2">
            <UserAvatar user={m} className="h-11 w-11" link />
            <div className="flex-1"><p className="font-semibold">{m.name}</p><p className="text-xs text-muted-foreground">{m.city ?? ""}</p></div>
            <Button size="sm" onClick={() => act(m.id, "approve")}>Approve</Button>
            <Button size="sm" variant="secondary" onClick={() => act(m.id, "reject")}>Decline</Button>
          </div>
        ))}
      </div>
      <div className="card space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-xl font-bold"><Settings className="h-5 w-5" />Group settings</h2>
        <div className="relative h-28 overflow-hidden rounded-xl bg-secondary">
          {form.coverUrl && <img src={form.coverUrl} alt="" className="h-full w-full object-cover" />}
          <ImagePicker label="Change cover" className="absolute bottom-2 right-2 bg-card/90" onUploaded={(coverUrl) => setForm({ ...form, coverUrl })} />
        </div>
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select value={form.privacy} onChange={(e) => setForm({ ...form, privacy: e.target.value as "public" | "private" })} className="h-10 w-full rounded-lg border bg-card px-3 text-sm">
          <option value="public">Public</option><option value="private">Private</option>
        </select>
        <Button className="w-full" onClick={save}>Save changes</Button>
        <Button variant="destructive" className="w-full" onClick={remove}><Trash2 />Delete group</Button>
      </div>
    </div>
  );
}
