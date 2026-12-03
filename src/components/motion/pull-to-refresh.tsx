"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { animate, m, useMotionValue, useTransform } from "framer-motion";
import { ArrowDown, Loader2 } from "lucide-react";
import { useSWRConfig } from "swr";
import { useUIStore } from "@/stores/ui-store";

const THRESHOLD = 72; // px of (resisted) pull needed to refresh
const MAX = 110;
// pages where pulling down at the top refreshes everything on screen
const ENABLED = [/^\/$/, /^\/profile\//, /^\/groups/, /^\/friends/, /^\/notifications/, /^\/watch/, /^\/pages/, /^\/events/, /^\/marketplace/, /^\/saved/, /^\/memories/];

/**
 * Native-feeling pull-to-refresh for touch devices: drag down at the top of the page, the content
 * follows with rubber-band resistance, release past the threshold to revalidate all data (SWR) and the feed.
 */
export function PullToRefresh({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { mutate } = useSWRConfig();
  const bumpFeed = useUIStore((s) => s.bumpFeed);
  const storyOpen = useUIStore((s) => !!s.storyViewer);
  const y = useMotionValue(0);
  const [refreshing, setRefreshing] = useState(false);
  const [armed, setArmed] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pulling = useRef(false);
  const enabled = ENABLED.some((r) => r.test(pathname)) && !storyOpen;

  const rotate = useTransform(y, [0, THRESHOLD], [0, 180]);
  const opacity = useTransform(y, [0, 24, THRESHOLD], [0, 0.6, 1]);
  const scale = useTransform(y, [0, THRESHOLD], [0.6, 1]);

  useEffect(() => {
    if (!enabled) return;
    const blocked = () => !!document.querySelector('[role="dialog"]');

    const onStart = (e: TouchEvent) => {
      if (refreshing || window.scrollY > 0 || blocked() || e.touches.length !== 1) return;
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      pulling.current = false;
    };
    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0].clientY - start.current.y;
      const dx = e.touches[0].clientX - start.current.x;
      if (!pulling.current) {
        // only a mostly-vertical downward drag starting at the very top counts
        if (dy < 8 || Math.abs(dx) > Math.abs(dy) || window.scrollY > 0) { if (dy < 0 || Math.abs(dx) > 12) start.current = null; return; }
        pulling.current = true;
      }
      e.preventDefault(); // stop the browser's own overscroll / reload
      const resisted = Math.min(MAX, dy * 0.5);
      y.set(resisted);
      setArmed(resisted >= THRESHOLD);
    };
    const onEnd = async () => {
      if (!start.current) return;
      start.current = null;
      if (!pulling.current) return;
      pulling.current = false;
      if (y.get() >= THRESHOLD) {
        setRefreshing(true);
        animate(y, 56, { type: "spring", stiffness: 400, damping: 30 });
        navigator.vibrate?.(10);
        bumpFeed();
        await Promise.all([mutate(() => true), new Promise((r) => setTimeout(r, 700))]);
        setRefreshing(false);
      }
      setArmed(false);
      animate(y, 0, { type: "spring", stiffness: 400, damping: 34 });
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled, refreshing, y, mutate, bumpFeed]);

  return (
    <>
      <m.div
        aria-hidden={!refreshing}
        role="status"
        aria-label={refreshing ? "Refreshing" : undefined}
        style={{ y, opacity, scale }}
        className="pointer-events-none fixed left-1/2 top-[3.25rem] z-30 -ml-5 flex h-10 w-10 items-center justify-center rounded-full border bg-card text-brand shadow-lift md:hidden"
      >
        {refreshing ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <m.span style={{ rotate }} className={armed ? "text-brand" : "text-muted-foreground"}><ArrowDown className="h-5 w-5" /></m.span>
        )}
      </m.div>
      <m.div style={{ y }}>{children}</m.div>
    </>
  );
}
