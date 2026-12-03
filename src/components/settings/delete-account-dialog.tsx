"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Permanent account deletion (required by the App Store / Google Play for apps with sign-up). */
export function DeleteAccountDialog({ hasPassword, children }: { hasPassword: boolean; children: (open: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = hasPassword ? value.length > 0 : value === "DELETE";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/me", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(hasPassword ? { password: value } : { confirm: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't delete your account");
      window.location.href = "/login?deleted=1";
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      {children(() => setOpen(true))}
      <Dialog open={open} onOpenChange={(o) => { if (!busy) { setOpen(o); setValue(""); setError(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4 p-4 pt-0">
            <div className="flex gap-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>This permanently deletes your profile, posts, photos, stories, comments, messages and friends. It can&apos;t be undone.</p>
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">{hasPassword ? "Enter your password to confirm" : <>Type <b>DELETE</b> to confirm</>}</span>
              <Input
                type={hasPassword ? "password" : "text"}
                autoComplete={hasPassword ? "current-password" : "off"}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus
              />
            </label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex items-center justify-between gap-2">
              <Link href="/privacy#deletion" className="text-sm text-muted-foreground hover:underline">What gets deleted?</Link>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
                <Button type="submit" variant="destructive" disabled={!ready || busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete account
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
