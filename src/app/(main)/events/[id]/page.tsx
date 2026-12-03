"use client";
import { SafeImg } from "@/components/shared/safe-img";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { format } from "date-fns";
import { Calendar, Clock, MapPin, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSpinner } from "@/components/shared/spinner";
import { RsvpButtons } from "@/components/events/rsvp-buttons";
import { api } from "@/lib/utils";
import type { UserLite } from "@/types";

type EventDetail = { id: string; title: string; description: string; coverUrl: string | null; location: string; startsAt: string; host: UserLite; going: UserLite[]; interested: UserLite[]; myStatus: string | null; isHost: boolean };

export default function EventPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { data: e, mutate, error } = useSWR<EventDetail>(`/api/events/${params.id}`);
  if (error) return <main className="mx-auto max-w-xl p-4"><EmptyState illustration="events" title="Event not found" /></main>;
  if (!e) return <PageSpinner />;
  const d = new Date(e.startsAt);
  return (
    <main className="mx-auto max-w-4xl space-y-4 px-0 py-4 sm:px-4">
      <div className="card overflow-hidden">
        <div className="h-[200px] bg-gradient-to-r from-red-400/60 to-orange-400/60 sm:h-[320px]">{e.coverUrl && <SafeImg src={e.coverUrl} alt="" priority maxWidth={1440} className="h-full w-full object-cover" />}</div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border bg-card shadow-sm">
            <span className="text-xs font-bold uppercase text-red-500">{format(d, "MMM")}</span><span className="text-2xl font-bold leading-none">{format(d, "d")}</span>
          </div>
          <div className="flex-1">
            <p className="font-semibold uppercase text-red-500">{format(d, "EEEE, MMMM d, yyyy 'at' HH:mm")}</p>
            <h1 className="text-2xl font-bold">{e.title}</h1>
            <p className="text-muted-foreground">{e.location}</p>
          </div>
          <div className="w-full sm:w-64">
            {e.isHost ? (
              <Button variant="secondary" className="w-full" onClick={async () => { if (!confirm("Delete this event?")) return; await api(`/api/events/${e.id}`, "DELETE"); toast.success("Event deleted"); router.push("/events"); }}><Trash2 />Delete event</Button>
            ) : <RsvpButtons id={e.id} status={e.myStatus} onChange={() => mutate()} />}
          </div>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
        <div className="card space-y-3 p-4">
          <h2 className="text-xl font-bold">Details</h2>
          <p className="flex items-center gap-3"><User className="h-5 w-5 text-muted-foreground" />Event by <Link href={`/profile/${e.host.id}`} className="font-semibold hover:underline">{e.host.name}</Link></p>
          <p className="flex items-center gap-3"><MapPin className="h-5 w-5 text-muted-foreground" />{e.location}</p>
          <p className="flex items-center gap-3"><Clock className="h-5 w-5 text-muted-foreground" />{format(d, "PPPP p")}</p>
          {e.description && <p className="whitespace-pre-wrap pt-2">{e.description}</p>}
        </div>
        <div className="card space-y-3 p-4">
          <h2 className="text-xl font-bold">Guests</h2>
          <div className="flex justify-around text-center">
            <div><p className="text-2xl font-bold">{e.going.length}</p><p className="text-sm text-muted-foreground">Going</p></div>
            <div><p className="text-2xl font-bold">{e.interested.length}</p><p className="text-sm text-muted-foreground">Interested</p></div>
          </div>
          {[...e.going, ...e.interested].map((u) => (
            <Link key={u.id} href={`/profile/${u.id}`} className="flex items-center gap-2 rounded-lg p-1 hover:bg-secondary"><UserAvatar user={u} className="h-8 w-8" /><span className="text-sm font-medium">{u.name}</span></Link>
          ))}
        </div>
      </div>
    </main>
  );
}
