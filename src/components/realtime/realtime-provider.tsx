"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSWRConfig } from "swr";
import { toast } from "sonner";
import { useMe } from "@/hooks/use-me";
import { useOnReconnect, useRealtime } from "@/hooks/use-realtime";
import { useLiveStore, type NewPostEvent } from "@/stores/live-store";
import { useChatStore } from "@/stores/chat-store";
import { HEARTBEAT_MS } from "@/lib/constants";
import { api } from "@/lib/utils";
import type { Message, Notification } from "@/types";
import { NotificationToast, MessageToast } from "./toasts";

const startsWith = (...prefixes: string[]) => (key: unknown) => typeof key === "string" && prefixes.some((p) => key.startsWith(p));
const OFFLINE_DEBOUNCE_MS = 6_000;

/**
 * Mounted once in the main layout. Owns the user's realtime channel and fans events out to the UI:
 * navbar badges, notification toasts, chat windows, presence dots and the feed's "New posts" pill.
 * Also sends the presence heartbeat and the "going offline" beacon.
 */
export function RealtimeProvider() {
  const { me } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const { mutate } = useSWRConfig();
  const { tick, setPresence, addNewPost } = useLiveStore.getState();
  const offlineTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // ── heartbeat (online), offline beacon, 15s clock ──
  useEffect(() => {
    if (!me) return;
    const beat = () => fetch("/api/me/heartbeat", { method: "POST" }).catch(() => {});
    beat();
    const hb = setInterval(beat, HEARTBEAT_MS);
    const clock = setInterval(tick, 15_000);
    const onVisible = () => document.visibilityState === "visible" && (beat(), tick());

    // Other tabs of this app: don't announce "offline" while another tab is still open.
    const tabId = Math.random().toString(36).slice(2);
    const others = new Map<string, number>();
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("socialhub-tabs");
      bc.onmessage = (e) => {
        if (e.data?.type === "alive") others.set(e.data.tabId, Date.now());
        if (e.data?.type === "bye") others.delete(e.data.tabId);
      };
    } catch {}
    const alive = setInterval(() => bc?.postMessage({ type: "alive", tabId }), 4_000);
    bc?.postMessage({ type: "alive", tabId });
    const onHide = () => {
      bc?.postMessage({ type: "bye", tabId });
      const otherTabOpen = [...others.values()].some((t) => Date.now() - t < 9_000);
      if (!otherTabOpen) navigator.sendBeacon?.("/api/me/offline");
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(hb);
      clearInterval(clock);
      clearInterval(alive);
      bc?.close();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", onHide);
    };
  }, [me, tick]);

  // ── everything that happens on my private channel ──
  useRealtime(me ? `private-user-${me.id}` : null, [], (event, data) => {
    switch (event) {
      case "notification": {
        const n = data as Notification;
        mutate("/api/me/badges");
        mutate(startsWith("/api/notifications"));
        if (n.type === "friend_request" || n.type === "friend_accept") mutate(startsWith("/api/friends/list", "/api/sidebar"));
        toast.custom(
          (id) => (
            <NotificationToast
              n={n}
              onOpen={() => {
                toast.dismiss(id);
                api(`/api/notifications/${n.id}`, "PATCH", { isRead: true }).then(() => mutate("/api/me/badges")).catch(() => {});
                if (n.link) router.push(n.link);
              }}
              onClose={() => toast.dismiss(id)}
            />
          ),
          { duration: 6000 },
        );
        break;
      }
      case "message": {
        const { conversationId, message } = data as { conversationId: string; message: Message };
        mutate("/api/me/badges");
        mutate(startsWith("/api/conversations?"));
        const path = pathRef.current;
        if (path === `/messages/${conversationId}`) break;
        const desktop = window.matchMedia("(min-width: 768px)").matches;
        if (desktop && !path.startsWith("/messages")) {
          // Facebook-style: the chat window pops open (or stays as a bubble if the user minimized it)
          const { open, openChat } = useChatStore.getState();
          if (!open.includes(conversationId)) openChat(conversationId);
        } else {
          toast.custom(
            (id) => <MessageToast m={message} onOpen={() => { toast.dismiss(id); router.push(`/messages/${conversationId}`); }} />,
            { duration: 5000 },
          );
        }
        break;
      }
      case "read":
        mutate("/api/me/badges");
        mutate(startsWith("/api/conversations?"));
        break;
      case "notifications:read":
        mutate("/api/me/badges");
        mutate(startsWith("/api/notifications"));
        break;
      case "friends":
        mutate("/api/me/badges");
        mutate(startsWith("/api/friends/list", "/api/sidebar", "/api/users/"));
        break;
      case "presence": {
        const p = data as { userId: string; online: boolean; at: string };
        const timers = offlineTimers.current;
        clearTimeout(timers.get(p.userId));
        const apply = () => setPresence(p.userId, { online: p.online, at: new Date(p.at).getTime() });
        // a page reload sends offline → online within a second or two: don't flicker the dot
        if (p.online) apply();
        else timers.set(p.userId, setTimeout(apply, OFFLINE_DEBOUNCE_MS));
        break;
      }
      case "feed:new":
        addNewPost(data as NewPostEvent);
        break;
    }
  });

  // back online after a drop: refetch whatever we may have missed
  useOnReconnect(() => {
    mutate("/api/me/badges");
    mutate(startsWith("/api/conversations", "/api/notifications", "/api/sidebar", "/api/friends/list"));
  });

  return null;
}
