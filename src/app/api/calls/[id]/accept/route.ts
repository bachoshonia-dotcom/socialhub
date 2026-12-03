import { prisma } from "@/lib/prisma";
import { route, uuidParam, conflict } from "@/lib/api";
import { RING_TIMEOUT_MS, broadcast, callInclude, callPayload, finishCall, getCallFor, joinInfo } from "@/lib/calls";

/** POST /api/calls/:id/accept — answer a ringing call; returns the LiveKit room to join. */
export const POST = route<{ id: string }>(async ({ params, userId }) => {
  const id = uuidParam(params.id);
  const call = await getCallFor(id, userId);
  const me = call.conversation.participants.find((p) => p.user.id === userId)!.user;

  if (call.status === "ringing") {
    if (call.callerId === userId) throw conflict("You can't answer your own call");
    if (Date.now() - call.createdAt.getTime() > RING_TIMEOUT_MS + 5_000) {
      await finishCall(id, "missed");
      throw conflict("This call has ended");
    }
    const { count } = await prisma.call.updateMany({ where: { id, status: "ringing" }, data: { status: "active", answeredAt: new Date() } });
    if (count) {
      const updated = await prisma.call.findUniqueOrThrow({ where: { id }, include: callInclude });
      await broadcast(updated, { type: "accepted", by: userId });
      return { call: callPayload(updated, userId), join: await joinInfo(id, me) };
    }
  }
  const fresh = await prisma.call.findUniqueOrThrow({ where: { id }, include: callInclude });
  // already active (answered on this account's other device, or rejoining after a dropped connection)
  if (fresh.status === "active") return { call: callPayload(fresh, userId), join: await joinInfo(id, me) };
  throw conflict("This call has ended");
});
