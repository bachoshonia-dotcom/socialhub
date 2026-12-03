"use client";
import Link from "next/link";
import useSWR from "swr";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";
import { MENU_ITEMS } from "./menu-items";
import { SafeImg } from "@/components/shared/safe-img";

type SidebarData = { groups: { id: string; name: string; coverUrl: string | null }[] };

export function LeftSidebar() {
  const { me } = useMe();
  const { data } = useSWR<SidebarData>("/api/sidebar");
  return (
    <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[300px] shrink-0 overflow-y-auto px-2 py-4 scrollbar-thin lg:block">
      <Link href={`/profile/${me?.id ?? ""}`} className="flex items-center gap-3 rounded-xl p-2 transition-all hover:bg-card hover:shadow-soft">
        <UserAvatar user={me} className="h-9 w-9" />
        <span className="font-semibold">{me?.name}</span>
      </Link>
      {MENU_ITEMS.slice(0, 9).map((i) => (
        <Link key={i.href} href={i.href} className="group flex items-center gap-3 rounded-xl p-2 transition-all hover:bg-card hover:shadow-soft">
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-card shadow-soft transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3 ${i.color}`}><i.icon className="h-5 w-5" /></span>
          <span className="font-medium">{i.label}</span>
        </Link>
      ))}
      {!!data?.groups.length && (
        <>
          <div className="my-3 h-px bg-border" />
          <h3 className="px-2 pb-1 font-semibold text-muted-foreground">Your shortcuts</h3>
          {data.groups.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}`} className="flex items-center gap-3 rounded-xl p-2 transition-all hover:bg-card hover:shadow-soft">
              <span className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-brand-gradient"><SafeImg src={g.coverUrl ?? ""} alt="" maxWidth={320} sizes="36px" className="h-full w-full object-cover" /></span>
              <span className="truncate font-medium">{g.name}</span>
            </Link>
          ))}
        </>
      )}
      <p className="px-2 pt-4 text-xs text-muted-foreground">Privacy · Terms · Advertising · Cookies · SocialHub © {new Date().getFullYear()}</p>
    </aside>
  );
}
