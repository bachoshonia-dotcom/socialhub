import { prisma } from "@/lib/prisma";
import { route, body, badRequest, ApiError } from "@/lib/api";
import { startCallSchema } from "@/lib/validation";
import { assertParticipant } from "@/lib/chat";
import { assertNotBlocked } from "@/lib/privacy";
import { rateLimit } from "@/lib/rate-limit";
import { RING_TIMEOUT_MS, broadcast, callInclude, callPayload, callsConfigured, joinInfo, ring, sweepStaleCalls } from "@/lib/calls";

/** GET /api/calls — is calling available, and is anyone ringing me right now? (app start / page reload) */
export const GET = route(async ({ userId }) => {
  if (!callsConfigured()) return { enabled: false, incoming: [] };
  const rows = await prisma.call.findMany({
    where: {
      status: "ringing",
      callerId: { not: userId },
      createdAt: { gt: new Date(Date.now() - RING_TIMEOUT_MS) },
      conversation: { participants: { some: { userId } } },
    },
    include: callInclude,
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  return { enabled: true, incoming: rows.map((c) => callPayload(c, userId)) };
});

/**
 * POST /api/calls { conversationId, video } — start a call (direct conversations).
 * If the other person is already ringing me in this chat, I simply answer that call instead
 * (both pressed "call" at the same time); if a call here is already active, I rejoin it.
 */
export const POST = route(async ({ req, userId }) => {
  const b = await body(req, startCallSchema);
  await assertParticipant(b.conversationId, userId);
  const conv = await prisma.conversation.findUniqueOrThrow({
    where: { id: b.conversationId },
    select: { isGroup: true, participants: { select: { userId: true } } },
  });
  if (conv.isGroup) throw badRequest("Group calls aren't supported yet");
  const other = conv.participants.find((p) => p.userId !== userId)?.userId;
  if (!other) throw badRequest("There's nobody to call in this chat");
  await assertNotBlocked(userId, other);
  if (!callsConfigured()) throw new ApiError(503, "Calls aren't set up yet");
  rateLimit(`call:${userId}`, 20, 10 * 60_000);

  await sweepStaleCalls({ conversationId: b.conversationId });
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, name: true } });

  const existing = await prisma.call.findFirst({
    where: { conversationId: b.conversationId, status: { in: ["ringing", "active"] } },
    include: callInclude,
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    if (existing.status === "ringing" && existing.callerId !== userId) {
      const accepted = await prisma.call.update({ where: { id: existing.id }, data: { status: "active", answeredAt: new Date() }, include: callInclude });
      await broadcast(accepted, { type: "accepted", by: userId });
      return { call: callPayload(accepted, userId), join: await joinInfo(existing.id, me) };
    }
    return { call: callPayload(existing, userId), join: await joinInfo(existing.id, me) };
  }

  const call = await prisma.call.create({ data: { conversationId: b.conversationId, callerId: userId, video: b.video }, include: callInclude });
  await ring(call);
  return { call: callPayload(call, userId), join: await joinInfo(call.id, me) };
});
