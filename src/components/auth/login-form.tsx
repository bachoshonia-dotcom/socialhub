"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoogleButton } from "./google-button";

const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const OAUTH_ERRORS: Record<string, string> = {
  google_disabled: "Google sign-in is not configured.",
  email_unverified: "Your Google email address is not verified.",
  suspended: "Your account has been suspended.",
};

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const oauthError = params.get("error");
  const [error, setError] = useState(oauthError ? OAUTH_ERRORS[oauthError] ?? "Google sign-in failed. Please try again." : "");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent, demo = false) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await api<{ onboarded: boolean }>("/api/auth/login", "POST", {
        email: demo ? "demo@socialhub.com" : email,
        password: demo ? "password123" : password,
      });
      const next = params.get("callbackUrl");
      // only allow same-site relative redirects
      router.push(!res.onboarded ? "/onboarding" : next?.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="card card-static glass space-y-3 p-6 shadow-lift">
      {params.get("deleted") === "1" && (
        <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">Your account has been deleted. We&apos;re sorry to see you go.</p>
      )}
      <form onSubmit={submit} className="space-y-3">
        <Input className="h-12 text-base" type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input className="h-12 text-base" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button size="lg" className="w-full text-lg" disabled={loading}>{loading ? "Logging in…" : "Log in"}</Button>
      </form>
      <div className="text-center"><Link href="/forgot-password" className="text-sm text-brand hover:underline">Forgotten password?</Link></div>
      <GoogleButton enabled={googleEnabled} />
      <div className="h-px bg-border" />
      <div className="flex flex-col items-center gap-2 pt-1">
        <Button asChild variant="success" size="lg"><Link href="/register">Create new account</Link></Button>
        {DEMO && <Button variant="link" type="button" onClick={(e) => submit(e, true)} disabled={loading}>Try the demo account →</Button>}
      </div>
      <p className="pt-1 text-center text-xs text-muted-foreground"><Link href="/privacy" className="hover:underline">Privacy</Link> · <Link href="/terms" className="hover:underline">Terms</Link></p>
    </div>
  );
}
