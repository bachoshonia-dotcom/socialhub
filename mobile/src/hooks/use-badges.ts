import { useEffect } from "react";
import useSWR from "swr";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { useAuth } from "@/lib/auth";
import { subscribe } from "@/lib/realtime";

type Badges = { notifications: number; unreadMessages: number; friendRequests: number };

/** Tab-bar / header counters, kept live over the user's realtime channel. */
export function useBadges() {
  const { me } = useAuth();
  const swr = useSWR<Badges>(me ? "/api/me/badges" : null, { refreshInterval: 60_000 });
  const { mutate, data } = swr;
  useEffect(() => {
    if (!me) return;
    return subscribe(`private-user-${me.id}`, (event) => {
      if (["notification", "message", "read", "friend_request"].includes(event)) mutate();
    });
  }, [me, mutate]);
  useEffect(() => {
    if (data && Platform.OS !== "web") Notifications.setBadgeCountAsync(data.notifications + data.unreadMessages).catch(() => {});
  }, [data]);
  return swr.data ?? { notifications: 0, unreadMessages: 0, friendRequests: 0 };
}
