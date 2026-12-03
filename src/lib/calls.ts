import "server-only";
import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import type { Call } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError, forbidden, notFound } from "./api";
import { sendMessage } from "./chat";
import { sendPush } from "./push";
import { publish, userChannel } from "./realtime";
import { userSelect } from "./queries";

/**
 * Voice & video calls.
 *   • Media (audio/video) flows through LiveKit (an SFU with TURN built in, so calls connect on mobile
 *     networks and behind strict NATs). The LiveKit room name is the call id.
 *   • Ringing / accept / decline / hang-up is our own signalling: the call row in Postgres is the source
 *     of truth and every change is broadcast as a "call" event on each participant's user channel
 *     (realtime for open apps & tabs, push for phones in the background).
 *   • When a call finishes, a log entry ("Missed video call", "Voice call · 3:12") is posted to the chat.
 */

/** How long a call rings before it counts as missed. Clients use the same value for their own timers. */
export const RING_TIMEOUT_MS = 45_000;
/** An "active" call older than this was abandoned (both apps crashed) — close it. */
const MAX_CALL_MS = 4 * 60 * 60_000;

const env = () => ({
  url: process.env.LIVEKIT_URL ?? "",
  key: process.env.LIVEKIT_API_KEY ?? "",
  secret: process.env.LIVEKIT_API_SECRET ?? "",
});
export const callsConfigured = () => {
  const e = env();
  return Boolean(e.url && e.key && e.secret);
};
function assertConfigured() {
  if (!callsConfigured()) throw new ApiError(503, "Calls aren't set up yet (LIVEKIT_* env vars are missing)");
}

/** Short-lived LiveKit token that lets `userId` into this call's room only. */
export async function joinInfo(callId: string, user: { id: string; name: string }) {
  assertConfigured();
  const { url, key, secret } = env();
  const at = new AccessToken(key, secret, { identity: user.id, name: user.name, ttl: "2h" });
  at.addGrant({ room: callId, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true });
  return { url, token: await at.toJwt() };
}

export const callInclude = {
  caller: { select: userSelect },
  conversation: {
    select: { id: true, isGroup: true, name: true, participants: { select: { user: { select: userSelect } } } },
  },
} as const;

type CallWithPeople = Call & {
  caller: { id: string; name: string; avatarUrl: string | null };
  conversation: { id: string; isGroup: boolean; name: string | null; participants: { user: { id: string; name: string; avatarUrl: string | null } }[] };
};

/** What clients get for a call (the "peer" is computed per viewer). */
export function callPayload(c: CallWithPeople, viewerId: string) {
  const people = c.conversation.participants.map((p) => p.user);
  const peer = people.find((u) => u.id !== viewerId) ?? c.caller;
  return {
    id: c.id,
    conversationId: c.conversationId,
    video: c.video,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
    answeredAt: c.answeredAt?.toISOString() ?? null,
    caller: c.caller,
    peer,
    ringTimeoutMs: RING_TIMEOUT_MS,
  };
}

export async function getCallFor(callId: string, userId: string) {
  const call = await prisma.call.findUnique({ where: { id: callId }, include: callInclude });
  if (!call) throw notFound("Call not found");
  if (!call.conversation.participants.some((p) => p.user.id === userId)) throw forbidden("You're not part of this call");
  return call;
}

const participantIds = (c: CallWithPeople) => c.conversation.participants.map((p) => p.user.id);

export async function broadcast(c: CallWithPeople, data: Record<string, unknown>) {
  await publish(participantIds(c).map(userChannel), "call", { callId: c.id, conversationId: c.conversationId, ...data });
}

/** Tells every participant's devices about a new call and pushes it to phones. */
export async function ring(c: CallWithPeople) {
  const others = participantIds(c).filter((id) => id !== c.callerId);
  await Promise.all([
    ...others.map((id) => publish(userChannel(id), "call", { type: "incoming", call: callPayload(c, id) })),
    // the caller's other tabs/devices learn about it too (so they don't ring)
    publish(userChannel(c.callerId), "call", { type: "outgoing", callId: c.id }),
    sendPush(others, {
      title: c.caller.name,
      body: c.video ? "📹 Incoming video call" : "📞 Incoming voice call",
      data: { type: "call", callId: c.id, conversationId: c.conversationId },
    }),
  ]);
}

const fmtDuration = (ms: number) => {
  const s = Math.max(1, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/**
 * Moves a ringing/active call to its final state exactly once (concurrent hang-ups are no-ops),
 * posts the call log message, tells every device and closes the LiveKit room.
 */
export async function finishCall(callId: string, status: "ended" | "missed" | "declined") {
  const now = new Date();
  const { count } = await prisma.call.updateMany({
    where: { id: callId, status: { in: ["ringing", "active"] } },
    data: { status, endedAt: now },
  });
  if (!count) return null; // someone else already finished it
  const c = await prisma.call.findUniqueOrThrow({ where: { id: callId }, include: callInclude });

  const kind = c.video ? "video" : "voice";
  const text =
    status === "missed" ? `Missed ${kind} call`
    : status === "declined" ? `${kind === "video" ? "Video" : "Voice"} call declined`
    : c.answeredAt ? `${kind === "video" ? "Video" : "Voice"} call · ${fmtDuration(now.getTime() - c.answeredAt.getTime())}`
    : `Missed ${kind} call`;

  await Promise.all([
    broadcast(c, { type: "ended", status }),
    // the log entry is "sent" by the caller; only a missed call is worth a push
    sendMessage(c.conversationId, c.callerId, text, null, undefined, { callId: c.id, push: status === "missed" }).catch((e) =>
      console.error("call log message failed", e),
    ),
    closeRoom(c.id),
  ]);
  return c;
}

/** Best effort: removes the LiveKit room so anybody still connected is disconnected. */
async function closeRoom(room: string) {
  if (!callsConfigured()) return;
  const { url, key, secret } = env();
  try {
    const svc = new RoomServiceClient(url.replace(/^ws/, "http"), key, secret);
    await Promise.race([svc.deleteRoom(room), new Promise((r) => setTimeout(r, 3000))]);
  } catch {
    // the room may never have been created (nobody joined) — fine
  }
}

/** Closes calls nobody finished: unanswered past the ring timeout, or "active" for hours. */
export async function sweepStaleCalls(where: { conversationId?: string } = {}) {
  const now = Date.now();
  const stale = await prisma.call.findMany({
    where: {
      ...where,
      OR: [
        { status: "ringing", createdAt: { lt: new Date(now - RING_TIMEOUT_MS - 15_000) } },
        { status: "active", answeredAt: { lt: new Date(now - MAX_CALL_MS) } },
      ],
    },
    select: { id: true, status: true },
    take: 50,
  });
  for (const s of stale) await finishCall(s.id, s.status === "ringing" ? "missed" : "ended");
  return stale.length;
}
