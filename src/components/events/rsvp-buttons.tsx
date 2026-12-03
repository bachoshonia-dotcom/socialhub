"use client";
import { Check, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/utils";

export function RsvpButtons({ id, status, onChange }: { id: string; status: string | null; onChange: () => void }) {
  async function set(s: string) {
    await api(`/api/events/${id}`, "POST", { status: status === s ? null : s });
    onChange();
  }
  return (
    <div className="flex gap-2">
      <Button size="sm" className="flex-1" variant={status === "going" ? "default" : "secondary"} onClick={() => set("going")}><Check />Going</Button>
      <Button size="sm" className="flex-1" variant={status === "interested" ? "soft" : "secondary"} onClick={() => set("interested")}><Star className={status === "interested" ? "fill-current" : ""} />Interested</Button>
    </div>
  );
}
