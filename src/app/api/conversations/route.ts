import { prisma } from "@/lib/prisma";
import { route, body } from "@/lib/api";
import { createConversationSchema } from "@/lib/validation";
import { userSelect } from "@/lib/queries";
import { getOrCreateDirectConversation } from "@/lib/chat";
import { viewer } from "@/lib/privacy";

const firstName = (u: { firstName: string }) => u.firstName;

export const GET = route(async ({ req, userId: uid }) => {
  const q = new URL(req.url).searchParams.get("q")?.toLowerCase().slice(0, 100) ?? "";
  const parts = await prisma.conversationParticipant.findMany({
    where: { userId: uid },
    include: {
      conversation: {
        include: {
          participants: { include: { user: { select: userSelect } } },
          messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: { select: { id: true, name: true } } } },
        },
      },
    },
    orderBy: { conversation: { updatedAt: "desc" } },
    take: 100,
  });
  return parts
    .map(({ conversation: c, lastReadAt }) => {
      const others = c.participants.filter((p) => p.userId !== uid).map((p) => p.user);
      const last = c.messages[0] ?? null;
      return {
        id: c.id,
        isGroup: c.isGroup,
        name: c.isGroup ? c.name ?? others.map(firstName).join(", ") : (others[0] as { name?: string })?.name ?? "You",
        imageUrl: c.isGroup ? c.imageUrl : others[0]?.avatarUrl ?? null,
        participants: others,
        lastMessage: last,
        unread: Boolean(last && last.senderId !== uid && last.createdAt > lastReadAt),
        updatedAt: c.updatedAt,
      };
    })
    .filter((c) => c.lastMessage || c.isGroup)
    .filter((c) => !q || c.name.toLowerCase().includes(q));
});

/** POST { userId } → direct chat, or { userIds, name } → group chat (friends only). */
export const POST = route(async ({ req, userId: uid }) => {
  const b = await body(req, createConversationSchema);
  if ("userId" in b) return { id: (await getOrCreateDirectConversation(uid, b.userId)).id };
  const v = await viewer(uid);
  const members = [...new Set(b.userIds)].filter((i) => i !== uid && v.friends.includes(i));
  const c = await prisma.conversation.create({
    data: { isGroup: true, name: b.name, participants: { create: [uid, ...members].map((userId) => ({ userId })) } },
  });
  return { id: c.id };
});
