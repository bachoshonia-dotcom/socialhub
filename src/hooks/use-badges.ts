"use client";
import useSWR from "swr";
import { useMe } from "./use-me";

type Badges = { notifications: number; unreadMessages: number; friendRequests: number };

/** Navbar counters. Kept live by RealtimeProvider (it revalidates this key on every relevant event). */
export function useBadges() {
  const { me } = useMe();
  const { data, mutate } = useSWR<Badges>(me ? "/api/me/badges" : null, { refreshInterval: 120_000 });
  return { badges: data ?? { notifications: 0, unreadMessages: 0, friendRequests: 0 }, refresh: mutate };
}
