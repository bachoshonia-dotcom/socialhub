"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Flag, Plus, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { ImagePicker } from "@/components/shared/image-picker";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PAGE_CATEGORIES } from "@/lib/constants";
import { api } from "@/lib/utils";

type PageItem = { id: string; name: string; category: string; description: string; avatarUrl: string | null; coverUrl: string | null; followerCount: number; likeCount: number; following: boolean; liked: boolean; isOwner: boolean };

export default function PagesPage() {
  return <Suspense fallback={<PageSpinner />}><Pages /></Suspense>;
}

function Pages() {
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const { data, mutate } = useSWR<PageItem[]>(`/api/pages?tab=${tab}`);
  useEffect(() => { if (sp.get("create")) setCreateOpen(true); }, [sp]);

  async function follow(p: PageItem) {
    await api(`/api/pages/${p.id}`, "POST", { action: "follow" });
    mutate();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Pages</h1>
        <Button onClick={() => setCreateOpen(true)}><Plus />Create new Page</Button>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">Discover</TabsTrigger>
          <TabsTrigger value="following">Following</TabsTrigger>
          <TabsTrigger value="mine">Your Pages</TabsTrigger>
        </TabsList>
      </Tabs>
      {!data ? <PageSpinner /> : !data.length ? <EmptyState illustration="feed" title="No pages here yet" description="Create a page for your brand, community or hobby." /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p) => (
            <div key={p.id} className="card overflow-hidden">
              <Link href={`/pages/${p.id}`}><SafeImg src={p.coverUrl ?? ""} alt="" maxWidth={828} className="h-28 w-full bg-gradient-to-r from-orange-400/60 to-pink-500/60 object-cover" /></Link>
              <div className="-mt-8 space-y-2 p-3">
                <UserAvatar user={{ name: p.name, avatarUrl: p.avatarUrl || null }} className="h-16 w-16 border-4 border-card" />
                <Link href={`/pages/${p.id}`} className="block font-semibold hover:underline">{p.name}</Link>
                <p className="text-sm text-muted-foreground">{p.category} · {p.followerCount} followers · <ThumbsUp className="inline h-3 w-3" /> {p.likeCount}</p>
                {p.isOwner ? <Button asChild variant="secondary" className="w-full"><Link href={`/pages/${p.id}`}>Manage</Link></Button>
                  : <Button variant={p.following ? "secondary" : "soft"} className="w-full" onClick={() => follow(p)}>{p.following ? "Following" : "Follow"}</Button>}
              </div>
            </div>
          ))}
        </div>
      )}
      <CreatePageDialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o && sp.get("create")) router.replace("/pages"); }} onCreated={(id) => router.push(`/pages/${id}`)} />
    </main>
  );
}

function CreatePageDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void }) {
  const [form, setForm] = useState({ name: "", category: PAGE_CATEGORIES[0], description: "", avatarUrl: "", coverUrl: "" });
  const [saving, setSaving] = useState(false);
  async function create() {
    setSaving(true);
    try {
      const p = await api<{ id: string }>("/api/pages", "POST", form);
      toast.success("Page created");
      onOpenChange(false);
      onCreated(p.id);
    } catch (e) { toast.error((e as Error).message); }
    setSaving(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Create a Page</DialogTitle></DialogHeader>
        <div className="space-y-3 overflow-y-auto p-4">
          <div className="relative h-28 overflow-hidden rounded-xl bg-gradient-to-r from-orange-400/60 to-pink-500/60">
            {form.coverUrl && <img src={form.coverUrl} alt="" className="h-full w-full object-cover" />}
            <ImagePicker label="Cover" className="absolute bottom-2 right-2 bg-card/90" onUploaded={(coverUrl) => setForm({ ...form, coverUrl })} />
          </div>
          <div className="flex items-center gap-3">
            <UserAvatar user={{ name: form.name || "P", avatarUrl: form.avatarUrl || null }} className="h-16 w-16" />
            <ImagePicker label="Profile picture" onUploaded={(avatarUrl) => setForm({ ...form, avatarUrl })} />
          </div>
          <Input placeholder="Page name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-10 w-full rounded-lg border bg-card px-3 text-sm">{PAGE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <Textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="p-4 pt-0"><Button className="w-full" disabled={!form.name.trim() || saving} onClick={create}>{saving ? "Creating…" : "Create Page"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
