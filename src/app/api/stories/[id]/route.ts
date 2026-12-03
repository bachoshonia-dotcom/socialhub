import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, notFound, forbidden } from "@/lib/api";
import { storyActionSchema } from "@/lib/validation";
import { viewer } from "@/lib/privacy";
import { notify } from "@/lib/notify";
import { getOrCreateDirectConversation, sendMessage } from "@/lib/chat";

type P = { id: string };

/** Only the owner and their friends can see / interact with a non-expired story. */
async function visibleStory(id: string, uid: string) {
  const story = await prisma.story.findUnique({ where: { id: uuidParam(id) } });
  if (!story || story.expiresAt <= new Date()) throw notFound("Story not found");
  if (story.userId !== uid && !(await viewer(uid)).friends.includes(story.userId)) throw notFound("Story not found");
  return story;
}

/** POST { action: "view" | "like" | "reply", message? } */
export const POST = route<P>(async ({ req, params, userId }) => {
  const story = await visibleStory(params.id, userId);
  const b = await body(req, storyActionSchema);
  const key = { storyId_userId: { storyId: story.id, userId } };
  if (b.action === "view") {
    if (story.userId !== userId) await prisma.storyView.upsert({ where: key, create: { storyId: story.id, userId }, update: {} });
    return { ok: true };
  }
  if (b.action === "like") {
    const existing = await prisma.storyView.findUnique({ where: key });
    const liked = !existing?.liked;
    await prisma.storyView.upsert({ where: key, create: { storyId: story.id, userId, liked }, update: { liked } });
    if (liked) await notify({ userId: story.userId, actorId: userId, type: "story_like", text: "liked your story ❤️" });
    return { liked };
  }
  const convo = await getOrCreateDirectConversation(userId, story.userId);
  await sendMessage(convo.id, userId, `↩️ Replied to your story: ${b.message}`, story.mediaUrl);
  return { ok: true, conversationId: convo.id };
});

export const DELETE = route<P>(async ({ params, userId }) => {
  const story = await prisma.story.findUnique({ where: { id: uuidParam(params.id) } });
  if (!story) throw notFound();
  if (story.userId !== userId) throw forbidden();
  await prisma.story.delete({ where: { id: story.id } });
  return { ok: true };
});
