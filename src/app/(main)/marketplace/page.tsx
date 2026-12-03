"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { Plus, Search, Store, Tag, X, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { useUpload } from "@/hooks/use-upload";
import { MARKET_CATEGORIES } from "@/lib/constants";
import { api, cn, formatPrice, timeAgo } from "@/lib/utils";
import type { Listing } from "@/types";

export default function MarketplacePage() {
  return <Suspense fallback={<PageSpinner />}><Marketplace /></Suspense>;
}

function Marketplace() {
  const sp = useSearchParams();
  const router = useRouter();
  const category = sp.get("category") ?? "";
  const mine = sp.get("mine") === "1";
  const [q, setQ] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [applied, setApplied] = useState({ q: "", min: "", max: "" });
  const [createOpen, setCreateOpen] = useState(false);
  const qs = new URLSearchParams({ ...(category && { category }), ...(applied.q && { q: applied.q }), ...(applied.min && { min: applied.min }), ...(applied.max && { max: applied.max }), ...(mine && { mine: "1" }) });
  const { data, mutate } = useSWR<Listing[]>(`/api/listings?${qs}`);
  useEffect(() => { if (sp.get("create")) setCreateOpen(true); }, [sp]);
  const nav = (params: Record<string, string>) => router.push(`/marketplace?${new URLSearchParams(params)}`);

  return (
    <div className="flex">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[340px] shrink-0 overflow-y-auto border-r bg-card p-3 md:block">
        <h1 className="mb-2 px-2 text-2xl font-bold">Marketplace</h1>
        <form onSubmit={(e) => { e.preventDefault(); setApplied({ q, min, max }); }} className="space-y-2 px-2">
          <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="rounded-full bg-secondary pl-9" placeholder="Search Marketplace" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="flex gap-2"><Input type="number" placeholder="Min $" value={min} onChange={(e) => setMin(e.target.value)} /><Input type="number" placeholder="Max $" value={max} onChange={(e) => setMax(e.target.value)} /></div>
          <Button size="sm" variant="secondary" className="w-full">Apply filters</Button>
        </form>
        <button onClick={() => nav({})} className={cn("mt-3 flex w-full items-center gap-3 rounded-lg p-2 font-semibold hover:bg-secondary", !category && !mine && "bg-secondary")}><span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white"><Store className="h-5 w-5" /></span>Browse all</button>
        <button onClick={() => nav({ mine: "1" })} className={cn("flex w-full items-center gap-3 rounded-lg p-2 font-semibold hover:bg-secondary", mine && "bg-secondary")}><span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary"><Tag className="h-5 w-5" /></span>Your listings</button>
        <Button className="my-3 w-full" variant="soft" onClick={() => setCreateOpen(true)}><Plus />Create new listing</Button>
        <h3 className="px-2 py-1 font-semibold">Categories</h3>
        {MARKET_CATEGORIES.map((c) => (
          <button key={c} onClick={() => nav({ category: c })} className={cn("block w-full rounded-lg p-2 text-left font-medium hover:bg-secondary", category === c && "bg-secondary")}>{c}</button>
        ))}
      </aside>

      <main className="flex-1 p-4">
        <div className="mb-3 flex gap-2 overflow-x-auto scrollbar-none md:hidden">
          <Button size="sm" onClick={() => setCreateOpen(true)}><Plus />Sell</Button>
          <button onClick={() => nav({ mine: "1" })} className="whitespace-nowrap rounded-full bg-secondary px-3 py-1.5 text-sm font-semibold">Your listings</button>
          {MARKET_CATEGORIES.map((c) => <button key={c} onClick={() => nav({ category: c })} className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold", category === c ? "bg-brand-light text-brand" : "bg-secondary")}>{c}</button>)}
        </div>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-xl font-bold">{mine ? "Your listings" : category || "Today's picks"}</h2>
          {(category || applied.q || applied.min || applied.max) && <button onClick={() => { setApplied({ q: "", min: "", max: "" }); setQ(""); setMin(""); setMax(""); nav({}); }} className="flex items-center gap-1 rounded-full bg-secondary px-2 py-1 text-xs font-semibold"><X className="h-3 w-3" />Clear</button>}
        </div>
        {!data ? <PageSpinner /> : !data.length ? <EmptyState illustration="market" title="No listings found" description="Try another category or be the first to sell something." action={<Button onClick={() => setCreateOpen(true)}>Create listing</Button>} /> : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {data.map((l) => (
              <div key={l.id} className="group">
                <Link href={`/marketplace/${l.id}`}>
                  <div className="relative aspect-square overflow-hidden rounded-xl bg-secondary">
                    <SafeImg src={l.mediaUrls[0] ?? ""} alt="" maxWidth={480} className="h-full w-full object-cover transition group-hover:scale-105" />
                    {l.sold && <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-xs font-bold text-white">SOLD</span>}
                  </div>
                  <p className="mt-1.5 text-lg font-bold">{formatPrice(l.price)}</p>
                  <p className="line-clamp-2 text-[15px] leading-snug">{l.title}</p>
                  <p className="text-sm text-muted-foreground">{l.location} · {timeAgo(l.createdAt)}</p>
                </Link>
                {mine && (
                  <div className="mt-2 flex gap-1">
                    <Button size="sm" variant="secondary" className="flex-1" onClick={async () => { await api(`/api/listings/${l.id}`, "PATCH", { sold: !l.sold }); mutate(); }}><CheckCircle2 />{l.sold ? "Relist" : "Mark sold"}</Button>
                    <Button size="sm" variant="secondary" onClick={async () => { if (!confirm("Delete listing?")) return; await api(`/api/listings/${l.id}`, "DELETE"); mutate(); toast.success("Listing deleted"); }}><Trash2 /></Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
      <CreateListingDialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o && sp.get("create")) router.replace("/marketplace"); }} onCreated={(id) => router.push(`/marketplace/${id}`)} />
    </div>
  );
}

function CreateListingDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void }) {
  const { upload, uploading } = useUpload();
  const [form, setForm] = useState({ title: "", price: "", category: MARKET_CATEGORIES[2], condition: "Used - Good", location: "", description: "" });
  const [images, setImages] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  async function create() {
    setSaving(true);
    try {
      const l = await api<{ id: string }>("/api/listings", "POST", { ...form, mediaUrls: images });
      toast.success("Listing published");
      onOpenChange(false);
      setForm({ ...form, title: "", price: "", description: "" });
      setImages([]);
      onCreated(l.id);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Item for sale</DialogTitle></DialogHeader>
        <div className="space-y-3 overflow-y-auto p-4">
          <div className="grid grid-cols-4 gap-2">
            {images.map((src, i) => (
              <div key={src} className="relative"><img src={src} alt="" className="aspect-square w-full rounded-lg object-cover" /><button onClick={() => setImages(images.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-card p-0.5"><X className="h-3 w-3" /></button></div>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-xs text-muted-foreground hover:bg-secondary">
              <Plus className="h-5 w-5" />{uploading ? "Uploading…" : "Add photos"}
              <input type="file" accept="image/*" multiple hidden onChange={async (e) => { const urls = await upload(e.target.files ?? []); setImages([...images, ...urls]); e.target.value = ""; }} />
            </label>
          </div>
          <Input placeholder="Title" value={form.title} onChange={set("title")} />
          <Input type="number" placeholder="Price ($)" value={form.price} onChange={set("price")} />
          <select value={form.category} onChange={set("category")} className="h-10 w-full rounded-lg border bg-card px-3 text-sm">{MARKET_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <select value={form.condition} onChange={set("condition")} className="h-10 w-full rounded-lg border bg-card px-3 text-sm">{["New", "Used - Like New", "Used - Good", "Used - Fair"].map((c) => <option key={c}>{c}</option>)}</select>
          <Input placeholder="Location" value={form.location} onChange={set("location")} />
          <Textarea placeholder="Description" value={form.description} onChange={set("description")} />
        </div>
        <div className="p-4 pt-0"><Button className="w-full" disabled={!form.title || !form.price || saving || uploading} onClick={create}>{saving ? "Publishing…" : "Publish"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
