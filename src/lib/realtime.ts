import "server-only";
import Pusher from "pusher";
import { prisma } from "./prisma";

/**
 * Realtime publishing. Two transports, same API:
 *  - Pusher (production; private channels authorized by /api/pusher/auth) — used when PUSHER_* is set.
 *  - Built-in Server-Sent Events (/api/realtime/stream) — zero-config fallback for local dev and
 *    single-instance self-hosting. It keeps connections in process memory, so it does NOT work across
 *    multiple serverless instances: on Vercel configure Pusher.
 */
let pusher: Pusher | null = null;
if (process.env.PUSHER_APP_ID && process.env.PUSHER_SECRET && process.env.NEXT_PUBLIC_PUSHER_KEY) {
  pusher = new Pusher({
    appId: process.env.PUSHER_APP_ID,
    key: process.env.NEXT_PUBLIC_PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "eu",
    useTLS: true,
  });
}
export const realtimeTransport = pusher ? "pusher" : "sse";

export const userChannel = (id: string) => `private-user-${id}`;
export const conversationChannel = (id: string) => `private-conversation-${id}`;

// ─── in-process bus for the SSE transport ───
export type Connection = { id: string; uid: string; channels: Set<string>; send: (msg: string) => void };
type Bus = { connections: Map<string, Connection> };
const g = globalThis as unknown as { __socialhubBus?: Bus };
export const bus: Bus = (g.__socialhubBus ??= { connections: new Map() });

function emitLocal(channels: string[], event: string, data: unknown) {
  const set = new Set(channels);
  for (const c of bus.connections.values()) {
    for (const ch of c.channels) {
      if (set.has(ch)) {
        c.send(JSON.stringify({ channel: ch, event, data }));
      }
    }
  }
}

/** Publish an event to one or many channels. Never throws — realtime is best-effort on top of the DB. */
export async function publish(channels: string | string[], event: string, data: unknown) {
  const list = [...new Set(Array.isArray(channels) ? channels : [channels])];
  if (!list.length) return;
  try {
    if (pusher) {
      for (let i = 0; i < list.length; i += 100) await pusher.trigger(list.slice(i, i + 100), event, data);
    } else {
      emitLocal(list, event, data);
    }
  } catch (e) {
    console.error("realtime publish failed", e);
  }
}

/** Who may listen to which channel: only your own user channel, and conversations you take part in. */
export async function canSubscribe(uid: string, channel: string) {
  if (channel === userChannel(uid)) return true;
  const conv = channel.match(/^private-conversation-([0-9a-f-]{36})$/);
  if (!conv) return false;
  return !!(await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId: conv[1], userId: uid } },
  }));
}

/** Verifies a Pusher webhook (HMAC with the app secret) and returns its events, or null if invalid. */
export function pusherWebhookEvents(headers: Record<string, string>, rawBody: string) {
  if (!pusher) return null;
  const hook = pusher.webhook({ headers, rawBody });
  return hook.isValid() ? hook.getEvents() : null;
}

/** True if this instance still has an open SSE connection for the user (another tab, or a reconnect). */
export const hasLocalConnection = (uid: string) => [...bus.connections.values()].some((c) => c.uid === uid);

export function authorizePusher(socketId: string, channel: string) {
  return pusher ? pusher.authorizeChannel(socketId, channel) : null;
}
