"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Search, Users, Flag } from "lucide-react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn } from "@/lib/utils";

type Quick = { people: { id: string; name: string; avatarUrl: string | null }[]; groups: { id: string; name: string; coverUrl: string | null }[]; pages: { id: string; name: string; avatarUrl: string | null }[] };

export function SearchBar({ className, autoFocus, onNavigate }: { className?: string; autoFocus?: boolean; onNavigate?: () => void }) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [focused, setFocused] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setFocused(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const { data } = useSWR<Quick>(debounced ? `/api/search?q=${encodeURIComponent(debounced)}` : null);
  const go = (href: string) => { setFocused(false); setQ(""); onNavigate?.(); router.push(href); };
  const hasResults = data && (data.people.length || data.groups.length || data.pages.length);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`); }}>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          placeholder="Search SocialHub"
          className="h-10 w-full rounded-full bg-secondary pl-9 pr-4 text-[15px] outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-brand/40"
        />
      </form>
      {focused && debounced && (
        <div className="absolute left-0 right-0 top-12 z-50 rounded-xl border bg-popover p-2 shadow-lg">
          {data?.people.map((p) => (
            <button key={p.id} onClick={() => go(`/profile/${p.id}`)} className="flex w-full items-center gap-3 rounded-lg p-2 hover:bg-secondary">
              <UserAvatar user={p} className="h-9 w-9" /> <span className="text-sm font-medium">{p.name}</span>
            </button>
          ))}
          {data?.groups.map((g) => (
            <button key={g.id} onClick={() => go(`/groups/${g.id}`)} className="flex w-full items-center gap-3 rounded-lg p-2 hover:bg-secondary">
              <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-secondary">{g.coverUrl ? <img src={g.coverUrl} alt="" className="h-full w-full object-cover" /> : <Users className="h-4 w-4" />}</span>
              <span className="text-sm font-medium">{g.name}</span>
            </button>
          ))}
          {data?.pages.map((p) => (
            <button key={p.id} onClick={() => go(`/pages/${p.id}`)} className="flex w-full items-center gap-3 rounded-lg p-2 hover:bg-secondary">
              <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-secondary">{p.avatarUrl ? <img src={p.avatarUrl} alt="" className="h-full w-full object-cover" /> : <Flag className="h-4 w-4" />}</span>
              <span className="text-sm font-medium">{p.name}</span>
            </button>
          ))}
          {data && !hasResults && <p className="p-2 text-sm text-muted-foreground">No quick results</p>}
          <Link href={`/search?q=${encodeURIComponent(debounced)}`} onClick={() => { setFocused(false); onNavigate?.(); }} className="mt-1 flex items-center gap-3 rounded-lg p-2 text-sm font-semibold text-brand hover:bg-secondary">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white"><Search className="h-4 w-4" /></span>
            Search for &quot;{debounced}&quot;
          </Link>
        </div>
      )}
    </div>
  );
}
