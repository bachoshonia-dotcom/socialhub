import "server-only";
import { prisma } from "./prisma";
import { sendPush } from "./push";
import { forbidden } from "./api";
import { assertNotBlocked } from "./privacy";
import { publish, conversationChannel, userChannel } from "./realtime";
import { messageInclude } from "./queries";

export async function getOrCreateDirectConversation(a: string, b: string) {
  if (a !== b) await assertNotBlocked(a, b);
  const existing = await prisma.conversation.findFirst({
    where: { isGroup: false, AND: [{ participants: { some: { userId: a } } }, { participants: { some: { userId: b } } }] },
    include: { participants: { select: { userId: true } } },
  });
  // a direct chat with b must contain exactly {a, b}
  if (existing && existing.participants.length === (a === b ? 1 : 2)) return existing;
  return prisma.conversation.create({
    data: { participants: { create: a === b ? [{ userId: a }] : [{ userId: a }, { userId: b }] } },
  });
}

export async function assertParticipant(conversationId: string, uid: string) {
  const p = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: uid } },
  });
  if (!p) throw forbidden("You're not part of this conversation");
  return p;
}

/**
 * Persists a message and fans it out instantly: the full message goes to the conversation channel
 * (open chat windows append it without refetching) and a summary to each recipient's user channel
 * (unread badge, conversation list, auto-open chat window). `clientId` is echoed back so the sender's
 * UI can swap its optimistic bubble for the real one.
 */
export type MessageExtras = { audioUrl?: string | null; audioDuration?: number | null; callId?: string | null; push?: boolean };

/**
 * Cloudinary transcodes on delivery: asking for .mp3 gives one format every browser and phone can play
 * (Chrome records webm/opus, which iOS can't play; Safari records mp4/aac).
 */
export function playableAudioUrl(url: string) {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\//.test(url) ? url.replace(/\.(webm|ogg|m4a|mp4|aac|wav)$/i, ".mp3") : url;
}

const pushBody = (content: string, imageUrl: string | null, extras: MessageExtras) =>
  content || (extras.audioUrl ? "🎤 Voice message" : imageUrl ? "📷 Sent a photo" : "New message");

export async function sendMessage(
  conversationId: string,
  senderId: string,
  content: string,
  imageUrl: string | null,
  clientId?: string,
  extras: MessageExtras = {},
) {
  const participants = await prisma.conversationParticipant.findMany({ where: { conversationId }, select: { userId: true } });
  const others = participants.map((p) => p.userId).filter((u) => u !== senderId);
  const conv = await prisma.conversation.findUniqueOrThrow({ where: { id: conversationId }, select: { isGroup: true, name: true } });
  if (!conv.isGroup && others[0]) await assertNotBlocked(senderId, others[0]);
  const now = new Date();
  const [msg] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId, senderId, content, imageUrl,
        audioUrl: extras.audioUrl ? playableAudioUrl(extras.audioUrl) : null,
        audioDuration: extras.audioUrl ? extras.audioDuration ?? null : null,
        callId: extras.callId ?? null,
      },
      include: messageInclude,
    }),
    prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: now } }),
    prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId: senderId } },
      data: { lastReadAt: now, typingAt: null },
    }),
  ]);
  const payload = { ...msg, clientId: clientId ?? null };
  await Promise.all([
    publish(conversationChannel(conversationId), "message", payload),
    publish(others.map(userChannel), "message", { conversationId, message: payload }),
    extras.push !== false &&
      sendPush(others, {
        title: conv.isGroup ? `${msg.sender.name} · ${conv.name ?? "Group"}` : msg.sender.name,
        body: pushBody(content, imageUrl, extras),
        data: { type: "message", conversationId },
      }),
  ]);
  return payload;
}

/** Marks every message from others as read (messages.is_read), moves my read pointer and tells everyone ("Seen"). */
export async function markRead(conversationId: string, uid: string) {
  const now = new Date();
  await prisma.$transaction([
    prisma.message.updateMany({ where: { conversationId, senderId: { not: uid }, isRead: false }, data: { isRead: true } }),
    prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId: uid } },
      data: { lastReadAt: now },
    }),
  ]);
  await Promise.all([
    publish(conversationChannel(conversationId), "read", { userId: uid, at: now.toISOString() }),
    // my other tabs / devices: refresh the unread badge
    publish(userChannel(uid), "read", { conversationId }),
  ]);
}
