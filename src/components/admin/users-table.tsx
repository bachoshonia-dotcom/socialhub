"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { MoreHorizontal, ShieldCheck, ShieldOff, UserX, UserCheck } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/shared/user-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { useMe } from "@/hooks/use-me";
import { api, timeAgo } from "@/lib/utils";
import { Confirm, LoadMore, SearchBox, fmtDate, useDebounced, usePaged } from "./shared";

type AdminUser = {
  id: string; name: string; email: string; avatarUrl: string | null; createdAt: string; lastActiveAt: string | null;
  isAdmin: boolean; bannedAt: string | null; onboarded: boolean; _count: { posts: number; reports: number };
};
type Action = "ban" | "unban" | "make_admin" | "remove_admin";

export function UsersTable() {
  const { me } = useMe();
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const list = usePaged<AdminUser>(`/api/admin/users${dq ? `?q=${encodeURIComponent(dq)}` : ""}`);
  const [confirm, setConfirm] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(u: AdminUser, action: Action) {
    setBusy(true);
    try {
      const res = await api<{ isAdmin: boolean; bannedAt: string | null }>(`/api/admin/users/${u.id}`, "PATCH", { action });
      list.mutate((pages) => pages?.map((p) => ({ ...p, items: p.items.map((x) => (x.id === u.id ? { ...x, ...res } : x)) })), { revalidate: false });
      toast.success({ ban: `${u.name} suspended and signed out everywhere`, unban: `${u.name} restored`, make_admin: `${u.name} is now an admin`, remove_admin: `Admin rights removed from ${u.name}` }[action]);
      setConfirm(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={q} onChange={setQ} placeholder="Search name or email" />
        {list.first?.total !== undefined && <p className="text-sm text-muted-foreground">{list.first.total.toLocaleString()} {dq ? "matching" : "total"}</p>}
      </div>

      <div className="card card-static overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b bg-secondary/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="px-4 py-3 font-semibold">User</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 text-right font-semibold">Posts</th><th className="px-4 py-3 font-semibold">Joined</th><th className="px-4 py-3 font-semibold">Last active</th><th className="w-12 px-2" /></tr>
            </thead>
            <tbody>
              {list.isLoading && Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0"><td className="px-4 py-3" colSpan={6}><Skeleton className="h-9 w-full rounded-xl" /></td></tr>
              ))}
              {list.items.map((u) => (
                <tr key={u.id} className="border-b transition-colors last:border-0 hover:bg-secondary/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/profile/${u.id}`} className="flex items-center gap-3">
                      <UserAvatar user={u} className="h-9 w-9" />
                      <span className="min-w-0"><span className="block truncate font-semibold">{u.name}</span><span className="block truncate text-xs text-muted-foreground">{u.email}</span></span>
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {u.bannedAt ? <Pill tone="danger"><UserX className="h-3 w-3" />Suspended</Pill> : <Pill tone="ok">Active</Pill>}
                      {u.isAdmin && <Pill tone="brand"><ShieldCheck className="h-3 w-3" />Admin</Pill>}
                      {!u.onboarded && <Pill>Onboarding</Pill>}
                      {u._count.reports > 0 && <Pill>{u._count.reports} report{u._count.reports > 1 ? "s" : ""} filed</Pill>}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{u._count.posts}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{fmtDate(u.createdAt)}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{u.lastActiveAt ? timeAgo(u.lastActiveAt) : "—"}</td>
                  <td className="px-2 py-2.5">
                    {u.id !== me?.id && (
                      <DropdownMenu>
                        <DropdownMenuTrigger className="rounded-full p-2 transition hover:bg-secondary" aria-label={`Actions for ${u.name}`}><MoreHorizontal className="h-4 w-4" /></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {u.bannedAt
                            ? <DropdownMenuItem onSelect={() => run(u, "unban")}><UserCheck className="mr-2 h-4 w-4" />Restore account</DropdownMenuItem>
                            : <DropdownMenuItem onSelect={() => setConfirm(u)} className="text-destructive"><UserX className="mr-2 h-4 w-4" />Suspend account</DropdownMenuItem>}
                          {!u.bannedAt && (u.isAdmin
                            ? <DropdownMenuItem onSelect={() => run(u, "remove_admin")}><ShieldOff className="mr-2 h-4 w-4" />Remove admin</DropdownMenuItem>
                            : <DropdownMenuItem onSelect={() => run(u, "make_admin")}><ShieldCheck className="mr-2 h-4 w-4" />Make admin</DropdownMenuItem>)}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.isLoading && !list.items.length && <EmptyState compact illustration="search" title="No users found" description={dq ? `Nobody matches “${dq}”.` : "No users yet."} />}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={() => list.setSize(list.size + 1)} />

      <Confirm
        open={!!confirm}
        title={`Suspend ${confirm?.name}?`}
        body="They are signed out on every device, can't log in again and stop receiving push notifications. You can restore the account later."
        action="Suspend"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm && run(confirm, "ban")}
      />
    </div>
  );
}

export function Pill({ children, tone }: { children: React.ReactNode; tone?: "ok" | "danger" | "brand" | "warn" }) {
  const c = {
    ok: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    danger: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
    brand: "bg-brand/10 text-brand dark:text-[#4B9BFF]",
    warn: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  }[tone ?? "ok"];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone ? c : "bg-secondary text-muted-foreground"}`}>{children}</span>;
}
