"use client";
import { Globe, Lock, Users } from "lucide-react";
import type { Privacy } from "@/types";

export const PRIVACY_OPTIONS: { value: Privacy; label: string; icon: typeof Globe; hint: string }[] = [
  { value: "public", label: "Public", icon: Globe, hint: "Anyone on SocialHub" },
  { value: "friends", label: "Friends", icon: Users, hint: "Only your friends" },
  { value: "only_me", label: "Only me", icon: Lock, hint: "Only you" },
];

export function PrivacyIcon({ privacy, className = "h-3 w-3" }: { privacy: Privacy; className?: string }) {
  const o = PRIVACY_OPTIONS.find((p) => p.value === privacy) ?? PRIVACY_OPTIONS[0];
  return <o.icon className={className} aria-label={o.label} />;
}

/** Audience selector for posts. */
export function PrivacySelect({ value, onChange }: { value: Privacy; onChange: (v: Privacy) => void }) {
  const current = PRIVACY_OPTIONS.find((p) => p.value === value) ?? PRIVACY_OPTIONS[0];
  return (
    <label className="relative inline-flex cursor-pointer items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold" title={current.hint}>
      <current.icon className="h-3 w-3" />
      {current.label} ▾
      <select
        aria-label="Who can see your post?"
        value={value}
        onChange={(e) => onChange(e.target.value as Privacy)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {PRIVACY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label} — {o.hint}</option>)}
      </select>
    </label>
  );
}
