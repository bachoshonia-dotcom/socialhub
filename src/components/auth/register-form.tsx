"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/utils";
import { GoogleButton } from "./google-button";

export function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api("/api/auth/register", "POST", form); // sets the session cookie
      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="card card-static glass p-6 shadow-lift">
      <h2 className="text-2xl font-bold">Create a new account</h2>
      <p className="mb-4 text-sm text-muted-foreground">It&apos;s quick and easy.</p>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Input placeholder="First name" value={form.firstName} onChange={set("firstName")} required />
          <Input placeholder="Surname" value={form.lastName} onChange={set("lastName")} required />
        </div>
        <Input type="email" placeholder="Email address" value={form.email} onChange={set("email")} required />
        <Input type="password" placeholder="New password (min. 8 characters)" value={form.password} onChange={set("password")} minLength={8} maxLength={72} required />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <p className="text-xs text-muted-foreground">
          By tapping Sign Up, you agree to our <Link href="/terms" className="text-brand hover:underline">Terms</Link> and{" "}
          <Link href="/privacy" className="text-brand hover:underline">Privacy Policy</Link>.
        </p>
        <Button variant="success" size="lg" className="w-full" disabled={loading}>{loading ? "Creating account…" : "Sign Up"}</Button>
      </form>
      <GoogleButton enabled={googleEnabled} />
      <p className="mt-4 text-center text-sm"><Link href="/login" className="text-brand hover:underline">Already have an account?</Link></p>
    </div>
  );
}
