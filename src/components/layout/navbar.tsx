"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { m } from "framer-motion";
import { Home, Users, MonitorPlay, UsersRound, Gamepad2, Search, ArrowLeft, Bell } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { useBadges } from "@/hooks/use-badges";
import { cn } from "@/lib/utils";
import { SearchBar } from "./search-bar";
import { NotificationsDropdown } from "./notifications-dropdown";
import { MessengerDropdown } from "./messenger-dropdown";
import { ProfileDropdown } from "./profile-dropdown";
import { CreateMenu } from "./create-menu";
import { NavIconButton } from "./nav-icon-button";

export const NAV_TABS = [
  { href: "/", icon: Home, label: "Home" },
  { href: "/friends", icon: Users, label: "Friends" },
  { href: "/watch", icon: MonitorPlay, label: "Watch" },
  { href: "/groups", icon: UsersRound, label: "Groups" },
  { href: "/gaming", icon: Gamepad2, label: "Gaming" },
];

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Navbar() {
  const pathname = usePathname();
  const { badges, refresh } = useBadges();
  const [mobileSearch, setMobileSearch] = useState(false);

  return (
    <header className="glass sticky top-0 z-40 h-14 border-b shadow-[0_1px_0_rgb(0_0_0/0.02)]">
      {mobileSearch && (
        <div className="absolute inset-0 z-10 flex items-center gap-2 bg-card px-2 animate-in fade-in slide-in-from-top-1 md:hidden">
          <button onClick={() => setMobileSearch(false)} className="rounded-full p-2 hover:bg-secondary"><ArrowLeft className="h-5 w-5" /></button>
          <SearchBar className="flex-1" autoFocus onNavigate={() => setMobileSearch(false)} />
        </div>
      )}
      <div className="flex h-full items-center justify-between gap-2 px-3">
        <div className="flex items-center gap-2 lg:w-[320px]">
          <Link href="/" aria-label="Home"><Logo /></Link>
          <span className="text-gradient font-display text-[26px] font-extrabold tracking-tight md:hidden">socialhub</span>
          <SearchBar className="hidden w-60 md:block" />
        </div>

        <nav className="hidden h-full flex-1 items-center justify-center md:flex">
          {NAV_TABS.map((t) => {
            const active = isActive(pathname, t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                title={t.label}
                className={cn(
                  "group relative flex h-full w-[min(112px,12vw)] items-center justify-center text-muted-foreground transition-colors",
                  active ? "text-brand" : "hover:text-foreground",
                )}
              >
                {!active && <span className="absolute inset-x-1 inset-y-1.5 rounded-xl bg-secondary opacity-0 transition-opacity group-hover:opacity-100" />}
                <span className="relative transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
                  <t.icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} />
                  {t.href === "/friends" && badges.friendRequests > 0 && (
                    <span className="absolute -right-3 -top-2 rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white ring-2 ring-card">{badges.friendRequests}</span>
                  )}
                </span>
                {active && <m.span layoutId="nav-underline" className="absolute bottom-0 left-3 right-3 h-[3px] rounded-t-full bg-brand" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-2 lg:w-[320px]">
          <NavIconButton label="Search" className="md:hidden" onClick={() => setMobileSearch(true)}><Search /></NavIconButton>
          <div className="hidden md:block"><CreateMenu /></div>
          <MessengerDropdown count={badges.unreadMessages} />
          <Link
            href="/notifications"
            aria-label="Notifications"
            className={cn("relative flex h-10 w-10 items-center justify-center rounded-full bg-secondary transition-all active:scale-95 md:hidden", pathname === "/notifications" && "bg-brand/10 text-brand")}
          >
            <Bell className="h-5 w-5" />
            {badges.notifications > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white ring-2 ring-card">{badges.notifications > 99 ? "99+" : badges.notifications}</span>
            )}
          </Link>
          <div className="hidden md:block"><NotificationsDropdown count={badges.notifications} onChange={refresh} /></div>
          <div className="hidden md:block"><ProfileDropdown /></div>
        </div>
      </div>
    </header>
  );
}
