import { prisma } from "@/lib/prisma";
import { route, body, query } from "@/lib/api";
import { messagesQuery, sendMessageSchema } from "@/lib/validation";
import { messageInclude } from "@/lib/queries";
import { assertParticipant, getOrCreateDirectConversation, sendMessage } from "@/lib/chat";

/** GET /api/messages?conversationId=&before=<ISO date>&limit= — message history (newest page first, returned oldest→newest). */
export const GET = route(async ({ req, userId }) => {
  const q = query(req, messagesQuery);
  await assertParticipant(q.conversationId, userId);
  const rows = await prisma.message.findMany({
    where: { conversationId: q.conversationId, ...(q.before ? { createdAt: { lt: new Date(q.before) } } : {}) },
    orderBy: { createdAt: "desc" },
    take: q.limit + 1,
    include: messageInclude,
  });
  const hasMore = rows.length > q.limit;
  const items = rows.slice(0, q.limit).reverse();
  return { items, nextBefore: hasMore ? items[0].createdAt.toISOString() : null };
});

/** POST /api/messages { conversationId | recipientId, content, imageUrl?, audioUrl?, audioDuration? } — send a message. */
export const POST = route(async ({ req, userId }) => {
  const b = await body(req, sendMessageSchema);
  const conversationId = b.conversationId ?? (await getOrCreateDirectConversation(userId, b.recipientId!)).id;
  await assertParticipant(conversationId, userId);
  const msg = await sendMessage(conversationId, userId, b.content, b.imageUrl ?? null, b.clientId, {
    audioUrl: b.audioUrl,
    audioDuration: b.audioDuration,
  });
  return { ...msg, conversationId };
});
