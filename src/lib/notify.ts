import "server-only";
import { prisma } from "./prisma";
import { publish, userChannel } from "./realtime";
import { sendPush } from "./push";

export type NotificationType =
  | "reaction" | "comment" | "reply" | "comment_like" | "friend_request" | "friend_accept" | "tag"
  | "share" | "follow" | "group_join" | "story_like" | "page" | "event";

/** Stores a notification and pushes it (with the actor) to the recipient instantly. */
export async function notify(input: {
  userId: string;
  actorId: string;
  type: NotificationType;
  postId?: string | null;
  link?: string | null;
  text?: string | null;
}) {
  if (input.userId === input.actorId) return;
  const n = await prisma.notification.create({
    data: input,
    include: { actor: { select: { id: true, name: true, avatarUrl: true } } },
  });
  await Promise.all([
    publish(userChannel(input.userId), "notification", {
      id: n.id, type: n.type, text: n.text, link: n.link, postId: n.postId, isRead: false, createdAt: n.createdAt, actor: n.actor,
    }),
    // mobile app: system notification (tapping it opens the post / profile)
    sendPush([input.userId], {
      title: "SocialHub",
      body: `${n.actor.name} ${n.text ?? ""}`.trim(),
      data: { type: "notification", id: n.id, notificationType: n.type, link: n.link, postId: n.postId, actorId: n.actor.id },
    }),
  ]);
}
