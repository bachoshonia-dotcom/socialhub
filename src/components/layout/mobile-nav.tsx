"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { m } from "framer-motion";
import { Home, Users, MonitorPlay, Menu, Plus } from "lucide-react";
import { useBadges } from "@/hooks/use-badges";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { isActive } from "./navbar";

/**
 * Floating glass bottom navigation on mobile (< md). Notifications live in the top bar on mobile.
 * Hides while scrolling down, comes back on scroll up; the active "bubble" slides between tabs.
 */
export function MobileNav() {
  const pathname = usePathname();
  const { badges } = useBadges();
  const openComposer = useUIStore((s) => s.openComposer);
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY.current) < 8) return;
      setHidden(y > lastY.current && y > 120);
      lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setHidden(false), [pathname]);

  // full-screen chat has its own composer at the bottom
  if (/^\/messages\/.+/.test(pathname)) return null;

  const left = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/friends", icon: Users, label: "Friends", count: badges.friendRequests },
  ];
  const right = [
    { href: "/watch", icon: MonitorPlay, label: "Watch" },
    { href: "/menu", icon: Menu, label: "Menu" },
  ];

  const item = (i: { href: string; icon: typeof Home; label: string; count?: number }) => {
    const active = isActive(pathname, i.href);
    return (
      <Link key={i.href} href={i.href} aria-label={i.label} aria-current={active ? "page" : undefined} className={cn("relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5", active ? "text-brand" : "text-muted-foreground")}>
        {active && <m.span layoutId="mobile-nav-bubble" className="absolute inset-x-1.5 inset-y-1 rounded-2xl bg-brand/10" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
        <m.span whileTap={{ scale: 0.85 }} className="relative">
          <i.icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.5 : 2} />
          {!!i.count && (
            <span className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-card">{i.count > 99 ? "99+" : i.count}</span>
          )}
        </m.span>
        <span className="relative text-[10px] font-semibold">{i.label}</span>
      </Link>
    );
  };

  return (
    <m.nav
      initial={false}
      animate={{ y: hidden ? 110 : 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 36 }}
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 md:hidden"
      aria-label="Main"
    >
      <div className="glass flex h-16 items-stretch rounded-[1.75rem] border px-1.5 shadow-lift">
        {left.map(item)}
        <div className="flex flex-1 items-center justify-center">
          <m.button
            whileTap={{ scale: 0.88, rotate: 90 }}
            whileHover={{ scale: 1.05 }}
            onClick={() => openComposer()}
            aria-label="Create post"
            className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-brand-gradient text-white shadow-glow ring-4 ring-background"
          >
            <Plus className="h-7 w-7" strokeWidth={2.5} />
          </m.button>
        </div>
        {right.map(item)}
      </div>
    </m.nav>
  );
}
