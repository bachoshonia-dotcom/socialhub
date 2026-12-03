"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { format } from "date-fns";
import { Calendar, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { ImagePicker } from "@/components/shared/image-picker";
import { api } from "@/lib/utils";
import { RsvpButtons } from "@/components/events/rsvp-buttons";

type EventItem = { id: string; title: string; description: string; coverUrl: string | null; location: string; startsAt: string; goingCount: number; interestedCount: number; myStatus: string | null; host: { id: string; name: string | null } };

export default function EventsPage() {
  return <Suspense fallback={<PageSpinner />}><Events /></Suspense>;
}


function Events() {
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState("upcoming");
  const [createOpen, setCreateOpen] = useState(false);
  const { data, mutate } = useSWR<EventItem[]>(`/api/events?tab=${tab}`);
  useEffect(() => { if (sp.get("create")) setCreateOpen(true); }, [sp]);

  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Events</h1>
        <Button onClick={() => setCreateOpen(true)}><Plus />Create new event</Button>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="going">Your events</TabsTrigger>
          <TabsTrigger value="hosting">Hosting</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
        </TabsList>
      </Tabs>
      {!data ? <PageSpinner /> : !data.length ? <EmptyState illustration="events" title="No events here yet" description="Create an event and invite your friends." /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((e) => (
            <div key={e.id} className="card overflow-hidden">
              <Link href={`/events/${e.id}`}><SafeImg src={e.coverUrl ?? ""} alt="" maxWidth={828} className="h-36 w-full bg-gradient-to-r from-red-400/60 to-orange-400/60 object-cover" /></Link>
              <div className="space-y-1.5 p-3">
                <p className="text-sm font-semibold uppercase text-red-500">{format(new Date(e.startsAt), "EEE, MMM d · HH:mm")}</p>
                <Link href={`/events/${e.id}`} className="line-clamp-1 text-lg font-bold hover:underline">{e.title}</Link>
                <p className="flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{e.location}</p>
                <p className="text-sm text-muted-foreground">{e.interestedCount} interested · {e.goingCount} going</p>
                <RsvpButtons id={e.id} status={e.myStatus} onChange={() => mutate()} />
              </div>
            </div>
          ))}
        </div>
      )}
      <CreateEventDialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o && sp.get("create")) router.replace("/events"); }} onCreated={(id) => router.push(`/events/${id}`)} />
    </main>
  );
}

function CreateEventDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void }) {
  const [form, setForm] = useState({ title: "", date: "", time: "19:00", location: "", description: "", coverUrl: "" });
  const [saving, setSaving] = useState(false);
  async function create() {
    setSaving(true);
    try {
      const e = await api<{ id: string }>("/api/events", "POST", { ...form, startsAt: new Date(`${form.date}T${form.time}`).toISOString() });
      toast.success("Event created");
      onOpenChange(false);
      onCreated(e.id);
    } catch (err) { toast.error((err as Error).message); }
    setSaving(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Create event</DialogTitle></DialogHeader>
        <div className="space-y-3 overflow-y-auto p-4">
          <div className="relative h-32 overflow-hidden rounded-xl bg-gradient-to-r from-red-400/60 to-orange-400/60">
            {form.coverUrl && <img src={form.coverUrl} alt="" className="h-full w-full object-cover" />}
            <ImagePicker label="Cover" className="absolute bottom-2 right-2 bg-card/90" onUploaded={(coverUrl) => setForm({ ...form, coverUrl })} />
          </div>
          <Input placeholder="Event name" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="flex gap-2">
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          </div>
          <Input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          <Textarea placeholder="What are the details?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="p-4 pt-0"><Button className="w-full" disabled={!form.title.trim() || !form.date || saving} onClick={create}>{saving ? "Creating…" : "Create event"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
