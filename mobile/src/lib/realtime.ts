import { AppState } from "react-native";
import { fetch as streamingFetch } from "expo/fetch";
import { API_URL, authHeaders, getToken } from "./api";

/**
 * Realtime for the app — the same channels/events as the web client:
 *   private-user-{id}          → "notification", "message", "read", "presence"…
 *   private-conversation-{id}  → "message", "typing", "read"
 * Transport: Pusher when EXPO_PUBLIC_PUSHER_KEY is set (required on Vercel), otherwise the
 * backend's SSE stream, read with expo/fetch (supports streaming response bodies).
 */
export type Handler = (event: string, data: any) => void;

const PUSHER_KEY = process.env.EXPO_PUBLIC_PUSHER_KEY;
const handlers = new Map<string, Set<Handler>>();

function dispatch(channel: string, event: string, data: unknown) {
  handlers.get(channel)?.forEach((h) => { try { h(event, data); } catch (e) { console.warn(e); } });
}

// ─── Pusher ───
let pusher: any = null;
async function getPusher() {
  if (pusher) return pusher;
  const { default: Pusher } = await import("pusher-js/react-native");
  pusher = new Pusher(PUSHER_KEY!, {
    cluster: process.env.EXPO_PUBLIC_PUSHER_CLUSTER || "eu",
    channelAuthorization: {
      endpoint: `${API_URL}/api/pusher/auth`,
      transport: "ajax",
      headersProvider: () => authHeaders(),
    },
  });
  return pusher;
}

// ─── SSE over expo/fetch ───
let controller: AbortController | null = null;
let connectionId: string | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;

async function sseChannel(channel: string, action: "subscribe" | "unsubscribe") {
  if (!connectionId || channel.startsWith("private-user-")) return; // the user channel is implicit
  await fetch(`${API_URL}/api/realtime/subscribe`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ connectionId, channel, action }),
  }).catch(() => {});
}

async function startSse() {
  if (controller || !getToken()) return;
  const ctl = new AbortController();
  controller = ctl;
  try {
    const res = await streamingFetch(`${API_URL}/api/realtime/stream`, { headers: authHeaders({ Accept: "text/event-stream" }), signal: ctl.signal });
    if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const frame = buf.slice(0, i);
        buf = buf.slice(i + 2);
        let event = "message";
        let data = "";
        for (const line of frame.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data += line.slice(5).trim();
        }
        if (!data) continue;
        const parsed = JSON.parse(data);
        if (event === "connected") {
          connectionId = parsed.connectionId;
          await Promise.all([...handlers.keys()].map((ch) => sseChannel(ch, "subscribe")));
        } else {
          dispatch(parsed.channel, parsed.event, parsed.data);
        }
      }
    }
  } catch {
    // network blip / server restart — fall through to reconnect
  }
  if (controller === ctl) {
    controller = null;
    connectionId = null;
    if (handlers.size && AppState.currentState === "active") retry = setTimeout(startSse, 3000);
  }
}

/** Subscribe to a channel; returns the unsubscribe function. */
export function subscribe(channel: string, handler: Handler) {
  let set = handlers.get(channel);
  const first = !set;
  if (!set) handlers.set(channel, (set = new Set()));
  set.add(handler);
  if (PUSHER_KEY) {
    if (first) getPusher().then((p) => p.subscribe(channel).bind_global((event: string, data: unknown) => {
      if (!event.startsWith("pusher:")) dispatch(channel, event, data);
    }));
  } else if (!controller) startSse();
  else if (first) sseChannel(channel, "subscribe");

  return () => {
    set!.delete(handler);
    if (set!.size) return;
    handlers.delete(channel);
    if (PUSHER_KEY) pusher?.unsubscribe(channel);
    else sseChannel(channel, "unsubscribe");
  };
}

export function disconnectRealtime() {
  clearTimeout(retry);
  controller?.abort();
  controller = null;
  connectionId = null;
  pusher?.disconnect();
  pusher = null;
}

// background → drop the socket (push notifications cover that time); foreground → reconnect
AppState.addEventListener("change", (s) => {
  if (s === "active") {
    if (handlers.size && !PUSHER_KEY) startSse();
    else pusher?.connect();
  } else if (s === "background") {
    clearTimeout(retry);
    controller?.abort();
    controller = null;
    pusher?.disconnect();
  }
});
