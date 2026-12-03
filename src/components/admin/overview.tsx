"use client";
import useSWR from "swr";
import { Activity, Ban, FileText, Flag, MessageCircle, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { DailyChart } from "./daily-chart";

type Stats = {
  totals: { users: number; posts: number; comments: number; openReports: number; activeToday: number; newUsers: number; newPosts: number; bannedUsers: number };
  series: { day: string; users: number; posts: number; comments: number }[];
  days: number;
};

const compact = (n: number) => (n >= 10_000 ? Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n) : n.toLocaleString());

export function Overview() {
  const { data, isLoading, error } = useSWR<Stats>("/api/admin/stats", { refreshInterval: 60_000 });
  if (error) return <p className="card card-static p-6 text-sm text-muted-foreground">Couldn&apos;t load statistics.</p>;
  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-2xl" />)}</div>
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-[290px] rounded-2xl" /><Skeleton className="h-[290px] rounded-2xl" /></div>
      </div>
    );
  }
  const { totals: t, series, days } = data;
  const tiles = [
    { label: "Users", value: t.users, note: `+${t.newUsers} in ${days} days`, icon: Users },
    { label: "Posts", value: t.posts, note: `+${t.newPosts} in ${days} days`, icon: FileText },
    { label: "Active today", value: t.activeToday, note: `${t.users ? Math.round((t.activeToday / t.users) * 100) : 0}% of users`, icon: Activity },
    { label: "Open reports", value: t.openReports, note: t.openReports ? "Needs review" : "All clear", icon: Flag, alert: t.openReports > 0 },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((s) => (
          <div key={s.label} className="card card-static p-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              {s.label}
              <s.icon className="h-4 w-4" />
            </div>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">{compact(s.value)}</p>
            <p className={`mt-0.5 text-xs ${s.alert ? "font-semibold text-rose-600 dark:text-rose-400" : "text-muted-foreground"}`}>
              {s.alert && <Flag className="mr-1 inline h-3 w-3" />}{s.note}
            </p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <DailyChart title="New users" subtitle={`Sign-ups per day, last ${days} days`} unit="Users" points={series.map((d) => ({ day: d.day, value: d.users }))} />
        <DailyChart title="New posts" subtitle={`Posts published per day, last ${days} days`} unit="Posts" points={series.map((d) => ({ day: d.day, value: d.posts }))} />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5"><MessageCircle className="h-4 w-4" />{t.comments.toLocaleString()} comments</span>
        <span className="flex items-center gap-1.5"><Ban className="h-4 w-4" />{t.bannedUsers} suspended accounts</span>
      </div>
    </div>
  );
}
