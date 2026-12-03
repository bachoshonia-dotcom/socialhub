"use client";
import { useEffect, useState } from "react";
import { Briefcase, Camera, Cake, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ImagePicker } from "@/components/shared/image-picker";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Logo } from "@/components/shared/logo";
import { useMe } from "@/hooks/use-me";
import { api, cn } from "@/lib/utils";

const STEPS = ["Your name", "Photos", "About you"];

export default function OnboardingPage() {
  const { me } = useMe();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", avatarUrl: "", coverUrl: "", bio: "", city: "", job: "", birthday: "" });

  useEffect(() => {
    if (me) setForm((f) => ({ ...f, firstName: me.firstName ?? "", lastName: me.lastName ?? "", avatarUrl: me.avatarUrl ?? "", coverUrl: me.coverUrl ?? "" }));
  }, [me]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function finish() {
    setSaving(true);
    try {
      await api("/api/me", "PATCH", { ...form, avatarUrl: form.avatarUrl || null, coverUrl: form.coverUrl || null, birthday: form.birthday || null, onboarded: true });
      toast.success("Welcome to SocialHub! 🎉");
      window.location.href = "/";
    } catch (e) {
      toast.error((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="card w-full max-w-xl overflow-hidden">
        <div className="flex items-center gap-3 border-b p-4">
          <Logo className="h-9 w-9" />
          <div className="flex-1">
            <h1 className="font-bold">Set up your profile</h1>
            <p className="text-xs text-muted-foreground">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>
          </div>
        </div>
        <div className="flex gap-1 px-4 pt-3">
          {STEPS.map((_, i) => <div key={i} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-brand" : "bg-secondary")} />)}
        </div>

        <div className="space-y-4 p-5">
          {step === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label>First name</Label><Input value={form.firstName} onChange={set("firstName")} /></div>
              <div className="space-y-2"><Label>Last name</Label><Input value={form.lastName} onChange={set("lastName")} /></div>
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="relative h-40 overflow-hidden rounded-xl bg-gradient-to-r from-brand/70 to-indigo-500/70">
                {form.coverUrl && <img src={form.coverUrl} alt="" className="h-full w-full object-cover" />}
                <ImagePicker className="absolute bottom-2 right-2 bg-card/90" label="Cover photo" onUploaded={(url) => setForm({ ...form, coverUrl: url })} />
              </div>
              <div className="-mt-12 ml-4 flex items-end gap-3">
                <div className="relative">
                  <UserAvatar user={{ name: `${form.firstName} ${form.lastName}`, avatarUrl: form.avatarUrl || null }} className="h-24 w-24 border-4 border-card text-2xl" />
                  <ImagePicker className="absolute bottom-0 right-0 rounded-full p-2" onUploaded={(url) => setForm({ ...form, avatarUrl: url })} />
                </div>
                <p className="pb-2 text-sm text-muted-foreground"><Camera className="mr-1 inline h-4 w-4" />Add a profile picture so friends can recognize you</p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="space-y-2"><Label>Bio</Label><Textarea placeholder="Describe who you are" maxLength={160} value={form.bio} onChange={set("bio")} /></div>
              <div className="space-y-2"><Label><MapPin className="mr-1 inline h-4 w-4" />Current city</Label><Input placeholder="e.g. Tbilisi" value={form.city} onChange={set("city")} /></div>
              <div className="space-y-2"><Label><Briefcase className="mr-1 inline h-4 w-4" />Work</Label><Input placeholder="e.g. Designer at Acme" value={form.job} onChange={set("job")} /></div>
              <div className="space-y-2"><Label><Cake className="mr-1 inline h-4 w-4" />Birthday</Label><Input type="date" value={form.birthday} onChange={set("birthday")} /></div>
            </div>
          )}
        </div>

        <div className="flex justify-between border-t p-4">
          <Button variant="ghost" onClick={() => (step === 0 ? finish() : setStep(step - 1))} disabled={saving}>
            {step === 0 ? "Skip for now" : "Back"}
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep(step + 1)} disabled={step === 0 && (!form.firstName.trim() || !form.lastName.trim())}>Next</Button>
          ) : (
            <Button onClick={finish} disabled={saving}>{saving ? "Saving…" : "Finish"}</Button>
          )}
        </div>
      </div>
    </main>
  );
}
