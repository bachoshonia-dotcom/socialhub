"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ImagePicker } from "@/components/shared/image-picker";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";
import { api } from "@/lib/utils";

const RELATIONSHIPS = ["", "Single", "In a relationship", "Engaged", "Married", "It's complicated"];

export function EditProfileDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void }) {
  const { me, mutate } = useMe();
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (me && open)
      setForm({
        firstName: me.firstName ?? "", lastName: me.lastName ?? "", bio: me.bio ?? "", city: me.city ?? "", hometown: me.hometown ?? "",
        job: me.job ?? "", education: me.education ?? "", relationship: me.relationship ?? "", avatarUrl: me.avatarUrl ?? "", coverUrl: me.coverUrl ?? "",
        birthday: me.birthday ? me.birthday.slice(0, 10) : "",
      });
  }, [me, open]);

  const field = (k: string, label: string, ph = "") => (
    <div className="space-y-1.5"><Label>{label}</Label><Input placeholder={ph} value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
  );

  async function save() {
    setSaving(true);
    try {
      await api("/api/me", "PATCH", { ...form, birthday: form.birthday || null });
      await mutate();
      toast.success("Profile updated");
      onSaved();
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setSaving(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Edit profile</DialogTitle></DialogHeader>
        <div className="space-y-5 overflow-y-auto p-4 scrollbar-thin">
          <section>
            <div className="mb-2 flex items-center justify-between"><h3 className="text-lg font-bold">Profile picture</h3><ImagePicker label="Edit" className="bg-transparent text-brand" onUploaded={(url) => setForm({ ...form, avatarUrl: url })} /></div>
            <div className="flex justify-center"><UserAvatar user={{ name: me?.name, avatarUrl: form.avatarUrl }} className="h-36 w-36 text-4xl" /></div>
          </section>
          <section>
            <div className="mb-2 flex items-center justify-between"><h3 className="text-lg font-bold">Cover photo</h3><ImagePicker label="Edit" className="bg-transparent text-brand" onUploaded={(url) => setForm({ ...form, coverUrl: url })} /></div>
            <div className="h-44 overflow-hidden rounded-xl bg-gradient-to-r from-brand/60 to-indigo-500/60">{form.coverUrl && <img src={form.coverUrl} alt="" className="h-full w-full object-cover" />}</div>
          </section>
          <section className="space-y-3">
            <h3 className="text-lg font-bold">Bio</h3>
            <Textarea maxLength={160} placeholder="Describe who you are" value={form.bio ?? ""} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </section>
          <section className="grid gap-3 sm:grid-cols-2">
            <h3 className="text-lg font-bold sm:col-span-2">Details</h3>
            {field("firstName", "First name")}
            {field("lastName", "Last name")}
            {field("job", "Work", "Designer at Acme")}
            {field("education", "Education", "University")}
            {field("city", "Current city", "Tbilisi")}
            {field("hometown", "Hometown", "Kutaisi")}
            <div className="space-y-1.5">
              <Label>Relationship</Label>
              <select value={form.relationship ?? ""} onChange={(e) => setForm({ ...form, relationship: e.target.value })} className="h-10 w-full rounded-lg border bg-card px-3 text-sm">
                {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r || "—"}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label>Birthday</Label><Input type="date" value={form.birthday ?? ""} onChange={(e) => setForm({ ...form, birthday: e.target.value })} /></div>
          </section>
        </div>
        <div className="border-t p-4"><Button className="w-full" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
