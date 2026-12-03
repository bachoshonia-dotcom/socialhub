import { prisma } from "@/lib/prisma";
import { route, uuidParam } from "@/lib/api";
import { assertParticipant } from "@/lib/chat";
import { rateLimit } from "@/lib/rate-limit";
import { publish, conversationChannel } from "@/lib/realtime";

export const POST = route<{ id: string }>(async ({ params, userId }) => {
  const id = uuidParam(params.id);
  await assertParticipant(id, userId);
  rateLimit(`typing:${userId}`, 60, 60_000);
  const p = await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId: id, userId } },
    data: { typingAt: new Date() },
    select: { user: { select: { id: true, firstName: true, name: true, avatarUrl: true } } },
  });
  await publish(conversationChannel(id), "typing", { userId, firstName: p.user.firstName, name: p.user.name, avatarUrl: p.user.avatarUrl });
  return { ok: true };
});
