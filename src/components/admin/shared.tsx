"use client";
import { useEffect, useState } from "react";
import useSWRInfinite from "swr/infinite";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export type Page<T> = { items: T[]; nextCursor: string | null; total?: number; counts?: Record<string, number> };

/** Cursor-paginated admin list (`?cursor=` from the previous page's `nextCursor`). */
export function usePaged<T>(base: string) {
  const sep = base.includes("?") ? "&" : "?";
  const swr = useSWRInfinite<Page<T>>((i, prev) => (i > 0 && !prev?.nextCursor ? null : i === 0 ? base : `${base}${sep}cursor=${prev!.nextCursor}`), {
    revalidateFirstPage: true,
  });
  const items = swr.data?.flatMap((p) => p.items) ?? [];
  const hasMore = !!swr.data?.[swr.data.length - 1]?.nextCursor;
  return { ...swr, items, hasMore, first: swr.data?.[0], loadingMore: swr.isValidating && swr.size > (swr.data?.length ?? 0) };
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block w-full sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-full border bg-card pl-10 pr-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
    </label>
  );
}

export function LoadMore({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return (
    <div className="flex justify-center pt-2">
      <Button variant="secondary" size="sm" onClick={onClick} disabled={loading}>{loading && <Loader2 className="animate-spin" />}Load more</Button>
    </div>
  );
}

/** Small confirm dialog for destructive admin actions. */
export function Confirm({
  open, title, body, action, onCancel, onConfirm, busy,
}: { open: boolean; title: string; body: React.ReactNode; action: string; onCancel: () => void; onConfirm: () => void; busy?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-sm p-6">
        <DialogTitle className="font-display text-lg font-bold">{title}</DialogTitle>
        <div className="mt-2 text-sm text-muted-foreground">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>{busy && <Loader2 className="animate-spin" />}{action}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—");
