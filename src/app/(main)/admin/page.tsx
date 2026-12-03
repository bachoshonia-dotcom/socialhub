"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Flag, FileText, ShieldCheck, Users } from "lucide-react";
import useSWR from "swr";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Overview } from "@/components/admin/overview";
import { UsersTable } from "@/components/admin/users-table";
import { PostsTable } from "@/components/admin/posts-table";
import { ReportsList } from "@/components/admin/reports-list";

const TABS = ["overview", "users", "posts", "reports"] as const;

export default function AdminPage() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = TABS.includes(params.get("tab") as never) ? params.get("tab")! : "overview";
  const { data: counts } = useSWR<{ counts: Record<string, number> }>("/api/admin/reports?status=open");
  const open = counts?.counts.open ?? 0;

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <header className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow"><ShieldCheck className="h-6 w-6" /></span>
        <div>
          <h1 className="font-display text-2xl font-bold">Admin panel</h1>
          <p className="text-sm text-muted-foreground">Users, moderation and site statistics</p>
        </div>
      </header>
      <Tabs value={tab} onValueChange={(t) => router.replace(`/admin?tab=${t}`, { scroll: false })}>
        <TabsList>
          <TabsTrigger value="overview"><BarChart3 className="mr-1.5 inline h-4 w-4" />Overview</TabsTrigger>
          <TabsTrigger value="users"><Users className="mr-1.5 inline h-4 w-4" />Users</TabsTrigger>
          <TabsTrigger value="posts"><FileText className="mr-1.5 inline h-4 w-4" />Posts</TabsTrigger>
          <TabsTrigger value="reports">
            <Flag className="mr-1.5 inline h-4 w-4" />Reports
            {open > 0 && <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold text-white">{open}</span>}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><Overview /></TabsContent>
        <TabsContent value="users"><UsersTable /></TabsContent>
        <TabsContent value="posts"><PostsTable /></TabsContent>
        <TabsContent value="reports"><ReportsList /></TabsContent>
      </Tabs>
    </main>
  );
}
