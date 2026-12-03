"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/utils";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("Passwords don't match");
    setLoading(true);
    try {
      await api("/api/auth/reset-password", "POST", { token, password });
      toast.success("Password updated — please log in");
      router.push("/login");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  if (!token) return <p className="text-sm">Invalid link. <Link href="/forgot-password" className="text-brand">Request a new one</Link>.</p>;
  return (
    <form onSubmit={submit} className="space-y-3">
      <Input type="password" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={72} required />
      <Input type="password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button className="w-full" disabled={loading}>{loading ? "Saving…" : "Reset password"}</Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="card card-static glass p-6 shadow-lift">
      <h2 className="mb-3 text-xl font-bold">Choose a new password</h2>
      <Suspense><ResetForm /></Suspense>
    </div>
  );
}
