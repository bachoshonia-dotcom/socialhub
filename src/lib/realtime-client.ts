"use client";
import type PusherType from "pusher-js";

/**
 * One realtime connection per browser tab, shared by every component.
 * Transport: Pusher when NEXT_PUBLIC_PUSHER_KEY is set, otherwise the built-in SSE stream.
 * Channels are ref-counted, so many components can listen to the same channel cheaply.
 */
export type RealtimeHandler = (event: string, data: unknown) => void;
export type RealtimeStatus = "connecting" | "connected" | "disconnected";

const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY;
export const realtimeTransport: "pusher" | "sse" = PUSHER_KEY ? "pusher" : "sse";

const handlers = new Map<string, Set<RealtimeHandler>>();
const statusListeners = new Set<(s: RealtimeStatus, reconnected: boolean) => void>();
let status: RealtimeStatus = "disconnected";
let everConnected = false;

function setStatus(s: RealtimeStatus) {
  if (s === status) return;
  status = s;
  const reconnected = s === "connected" && everConnected;
  if (s === "connected") everConnected = true;
  statusListeners.forEach((l) => l(s, reconnected));
}
function dispatch(channel: string, event: string, data: unknown) {
  handlers.get(channel)?.forEach((h) => {
    try {
      h(event, data);
    } catch (e) {
      console.error(e);
    }
  });
}

// ─── Pusher transport ───
let pusher: PusherType | null = null;
let pusherLoading: Promise<PusherType> | null = null;
async function getPusher() {
  if (pusher) return pusher;
  pusherLoading ??= import("pusher-js").then(({ default: Pusher }) => {
    pusher = new Pusher(PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "eu",
      // private channels are authorized by our API (the HttpOnly session cookie is sent automatically)
      channelAuthorization: { endpoint: "/api/pusher/auth", transport: "ajax" },
    });
    pusher.connection.bind("state_change", ({ current }: { current: string }) =>
      setStatus(current === "connected" ? "connected" : current === "connecting" ? "connecting" : "disconnected"),
    );
    return pusher;
  });
  return pusherLoading;
}

// ─── SSE transport ───
let source: EventSource | null = null;
let connectionId: string | null = null;
async function sseSubscribe(channel: string, action: "subscribe" | "unsubscribe") {
  if (!connectionId || channel.startsWith("private-user-")) return; // user channel is implicit
  await fetch("/api/realtime/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectionId, channel, action }),
  }).catch(() => {});
}
function startSse() {
  if (source) return;
  setStatus("connecting");
  source = new EventSource("/api/realtime/stream");
  source.addEventListener("connected", (e) => {
    connectionId = JSON.parse((e as MessageEvent).data).connectionId;
    // (re)subscribe everything we listen to on this new connection
    Promise.all([...handlers.keys()].map((ch) => sseSubscribe(ch, "subscribe"))).then(() => setStatus("connected"));
  });
  source.onmessage = (e) => {
    const { channel, event, data } = JSON.parse(e.data);
    dispatch(channel, event, data);
  };
  source.onerror = () => {
    connectionId = null;
    setStatus(source?.readyState === EventSource.CLOSED ? "disconnected" : "connecting");
    if (source?.readyState === EventSource.CLOSED) {
      // the server refused (e.g. logged out) — try again later instead of hammering it
      source = null;
      setTimeout(() => handlers.size && startSse(), 10_000);
    }
  };
}

/** Subscribe to a channel. Returns an unsubscribe function. */
export function subscribe(channel: string, handler: RealtimeHandler) {
  let set = handlers.get(channel);
  const isNew = !set;
  if (!set) handlers.set(channel, (set = new Set()));
  set.add(handler);

  if (realtimeTransport === "pusher") {
    if (isNew)
      getPusher().then((p) => {
        if (!handlers.has(channel)) return;
        p.subscribe(channel).bind_global((event: string, data: unknown) => {
          if (!event.startsWith("pusher:")) dispatch(channel, event, data);
        });
      });
  } else {
    startSse();
    if (isNew) sseSubscribe(channel, "subscribe");
  }

  return () => {
    const s = handlers.get(channel);
    if (!s) return;
    s.delete(handler);
    if (s.size) return;
    handlers.delete(channel);
    if (realtimeTransport === "pusher") pusher?.unsubscribe(channel);
    else sseSubscribe(channel, "unsubscribe");
  };
}

/** Listen to connection status. `reconnected` = we were connected before and came back: refetch missed data. */
export function onStatus(cb: (s: RealtimeStatus, reconnected: boolean) => void) {
  statusListeners.add(cb);
  cb(status, false);
  return () => {
    statusListeners.delete(cb);
  };
}

export function disconnectRealtime() {
  source?.close();
  source = null;
  connectionId = null;
  pusher?.disconnect();
  pusher = null;
  pusherLoading = null;
  setStatus("disconnected");
}
