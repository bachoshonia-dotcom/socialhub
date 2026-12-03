"use client";
import { SafeImg } from "@/components/shared/safe-img";
import { useState } from "react";
import Link from "next/link";
import { Globe, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/utils";
import type { Group } from "@/types";

export function GroupCard({ g, onChange }: { g: Group; onChange?: () => void }) {
  const [status, setStatus] = useState(g.membership?.status ?? null);
  async function join() {
    const r = await api<{ status: string }>(`/api/groups/${g.id}/membership`, "POST", { action: "join" });
    setStatus(r.status);
    toast.success(r.status === "pending" ? "Request sent to admins" : `You joined ${g.name}`);
    onChange?.();
  }
  return (
    <div className="card overflow-hidden">
      <Link href={`/groups/${g.id}`}><SafeImg src={g.coverUrl ?? ""} alt="" maxWidth={828} className="h-32 w-full bg-gradient-to-r from-brand/50 to-teal-400/50 object-cover" /></Link>
      <div className="space-y-2 p-3">
        <Link href={`/groups/${g.id}`} className="line-clamp-1 font-semibold hover:underline">{g.name}</Link>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          {g.privacy === "public" ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          {g.privacy === "public" ? "Public" : "Private"} group · {g.memberCount} members
        </p>
        {status === "active" ? (
          <Button asChild variant="secondary" className="w-full"><Link href={`/groups/${g.id}`}>View group</Link></Button>
        ) : status === "pending" ? (
          <Button variant="secondary" className="w-full" disabled>Requested</Button>
        ) : (
          <Button variant="soft" className="w-full" onClick={join}>Join group</Button>
        )}
      </div>
    </div>
  );
}
