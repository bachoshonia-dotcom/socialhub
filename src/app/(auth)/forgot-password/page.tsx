"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/utils";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await api<{ devLink?: string }>("/api/auth/forgot-password", "POST", { email }).catch(() => ({}) as { devLink?: string });
    setDevLink(res.devLink ?? null);
    setSent(true);
    setLoading(false);
  }

  return (
    <div className="card card-static glass p-6 shadow-lift">
      <h2 className="mb-1 text-xl font-bold">Find your account</h2>
      {sent ? (
        <div className="space-y-3 text-sm">
          <p>If an account exists for <b>{email}</b>, we&apos;ve sent a link to reset your password.</p>
          {devLink && (
            <div className="rounded-lg bg-secondary p-3">
              <p className="mb-1 font-semibold">Development mode — reset link:</p>
              <Link href={devLink.replace(/^https?:\/\/[^/]+/, "")} className="break-all text-brand hover:underline">{devLink}</Link>
            </div>
          )}
          <Button asChild variant="secondary" className="w-full"><Link href="/login">Back to log in</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-muted-foreground">Please enter your email address to search for your account.</p>
          <Input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <div className="flex justify-end gap-2">
            <Button asChild variant="secondary"><Link href="/login">Cancel</Link></Button>
            <Button disabled={loading}>{loading ? "Searching…" : "Search"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
