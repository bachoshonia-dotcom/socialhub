"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Globe, Lock } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ImagePicker } from "@/components/shared/image-picker";
import { api, cn } from "@/lib/utils";

export function CreateGroupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [privacy, setPrivacy] = useState<"public" | "private">("public");
  const [coverUrl, setCoverUrl] = useState("");
  const [saving, setSaving] = useState(false);

  async function create() {
    setSaving(true);
    try {
      const g = await api<{ id: string }>("/api/groups", "POST", { name, description, privacy, coverUrl: coverUrl || null });
      toast.success("Group created");
      onOpenChange(false);
      setName(""); setDescription(""); setCoverUrl("");
      router.push(`/groups/${g.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Create group</DialogTitle></DialogHeader>
        <div className="space-y-3 overflow-y-auto p-4">
          <div className="relative h-36 overflow-hidden rounded-xl bg-gradient-to-r from-brand/60 to-teal-400/60">
            {coverUrl && <img src={coverUrl} alt="" className="h-full w-full object-cover" />}
            <ImagePicker label="Add cover" className="absolute bottom-2 right-2 bg-card/90" onUploaded={setCoverUrl} />
          </div>
          <Input placeholder="Group name" value={name} onChange={(e) => setName(e.target.value)} />
          <Textarea placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            {(["public", "private"] as const).map((p) => (
              <button key={p} onClick={() => setPrivacy(p)} className={cn("rounded-xl border-2 p-3 text-left", privacy === p ? "border-brand bg-brand-light dark:bg-brand/10" : "border-border")}>
                <span className="flex items-center gap-2 font-semibold">{p === "public" ? <Globe className="h-4 w-4" /> : <Lock className="h-4 w-4" />}{p === "public" ? "Public" : "Private"}</span>
                <span className="text-xs text-muted-foreground">{p === "public" ? "Anyone can see posts and join." : "Only members see posts. Admins approve requests."}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 pt-0"><Button className="w-full" disabled={!name.trim() || saving} onClick={create}>{saving ? "Creating…" : "Create"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
