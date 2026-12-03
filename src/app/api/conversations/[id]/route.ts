import { prisma } from "@/lib/prisma";
import { route, uuidParam, notFound } from "@/lib/api";
import { userSelect } from "@/lib/queries";

/** Conversation header + latest 50 messages + typing / seen state. Older pages: GET /api/messages?before= */
export const GET = route<{ id: string }>(async ({ params, userId: uid }) => {
  const c = await prisma.conversation.findFirst({
    where: { id: uuidParam(params.id), participants: { some: { userId: uid } } },
    include: {
      participants: { include: { user: { select: userSelect } } },
      messages: { orderBy: { createdAt: "desc" }, take: 51, include: { sender: { select: userSelect } } },
    },
  });
  if (!c) throw notFound("Conversation not found");
  const others = c.participants.filter((p) => p.userId !== uid);
  const now = Date.now();
  const typing = others.filter((p) => p.typingAt && now - p.typingAt.getTime() < 4000).map((p) => p.user.firstName);
  const hasMore = c.messages.length > 50;
  const messages = c.messages.slice(0, 50).reverse();
  // "Seen": the last message I sent that every other participant has read
  const lastSeen = [...messages]
    .reverse()
    .find((m) => m.senderId === uid && others.length > 0 && others.every((o) => o.lastReadAt >= m.createdAt));
  const name = (u: unknown) => (u as { name: string }).name;
  return {
    id: c.id,
    isGroup: c.isGroup,
    name: c.isGroup ? c.name ?? others.map((o) => o.user.firstName).join(", ") : others[0] ? name(others[0].user) : "You",
    imageUrl: c.isGroup ? c.imageUrl : others[0]?.user.avatarUrl ?? null,
    participants: others.map((o) => o.user),
    messages,
    nextBefore: hasMore ? messages[0].createdAt.toISOString() : null,
    typing,
    seenMessageId: lastSeen?.id ?? null,
    seenBy: lastSeen ? others.filter((o) => o.lastReadAt >= lastSeen.createdAt).map((o) => o.user) : [],
  };
});
