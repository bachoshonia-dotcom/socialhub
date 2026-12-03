"use client";
import { useLiveStore } from "@/stores/live-store";
import { ONLINE_WINDOW_MS } from "@/lib/constants";

/**
 * Online status = freshest of (a) the lastActiveAt the component got from the API and (b) the latest
 * realtime presence event for that user. Re-evaluated every 15s so dots go away when heartbeats stop.
 */
export function useIsOnline(user?: { id?: string; lastActiveAt?: string | Date | null } | null) {
  const now = useLiveStore((s) => s.now);
  const live = useLiveStore((s) => (user?.id ? s.presence[user.id] : undefined));
  return computeOnline(user?.lastActiveAt, live, now);
}

export function computeOnline(lastActiveAt: string | Date | null | undefined, live: { online: boolean; at: number } | undefined, now: number) {
  const base = lastActiveAt ? new Date(lastActiveAt).getTime() : 0;
  if (live && live.at >= base) return live.online ? true : false;
  return base > 0 && Math.max(now, Date.now()) - base < ONLINE_WINDOW_MS;
}

/** Last time we know the user was active (for "Active 5m ago"). */
export function useLastActive(user?: { id?: string; lastActiveAt?: string | Date | null } | null) {
  const live = useLiveStore((s) => (user?.id ? s.presence[user.id] : undefined));
  const base = user?.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;
  return live && live.at > base ? new Date(live.at) : user?.lastActiveAt ? new Date(user.lastActiveAt) : null;
}
