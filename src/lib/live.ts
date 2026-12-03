import "server-only";
import { prisma } from "./prisma";
import { publish, userChannel } from "./realtime";
import { friendIds } from "./privacy";
import { ONLINE_WINDOW_MS } from "./constants";

const actorSelect = { id: true, name: true, avatarUrl: true } as const;
export const loadActor = (id: string) => prisma.user.findUniqueOrThrow({ where: { id }, select: actorSelect });

/**
 * Presence: a heartbeat only broadcasts when the user *becomes* online (offline → online), and the
 * offline beacon broadcasts when the tab closes. Friends' clients flip the green dot instantly; if a
 * browser dies without a beacon, the dot disappears once last_active_at is older than ONLINE_WINDOW_MS.
 */
export async function heartbeat(uid: string) {
  const before = await prisma.user.findUniqueOrThrow({ where: { id: uid }, select: { lastActiveAt: true } });
  const now = new Date();
  await prisma.user.update({ where: { id: uid }, data: { lastActiveAt: now } });
  const wasOffline = now.getTime() - before.lastActiveAt.getTime() > ONLINE_WINDOW_MS;
  if (wasOffline) await broadcastPresence(uid, true, now);
  return { online: true, broadcast: wasOffline };
}

export async function goOffline(uid: string) {
  const past = new Date(Date.now() - ONLINE_WINDOW_MS - 1000);
  await prisma.user.update({ where: { id: uid }, data: { lastActiveAt: past } });
  await broadcastPresence(uid, false, new Date());
}

async function broadcastPresence(uid: string, online: boolean, at: Date) {
  const friends = await friendIds(uid);
  await publish(friends.map(userChannel), "presence", { userId: uid, online, at: at.toISOString() });
}

/**
 * Tells everyone whose home / group feed would show this post that a new post exists.
 * Mirrors visiblePostsWhere: only users who are allowed to see the post are notified, so the
 * event (post id + author) never leaks a private post.
 */
export async function announcePost(post: { id: string; userId: string; privacy: string; groupId: string | null; pageId: string | null }) {
  if (post.privacy === "only_me") return;
  let recipients: string[] = [];
  if (post.groupId) {
    const members = await prisma.groupMember.findMany({ where: { groupId: post.groupId, status: "active" }, select: { userId: true } });
    recipients = members.map((m) => m.userId);
  } else if (post.pageId) {
    const follows = await prisma.pageFollow.findMany({ where: { pageId: post.pageId, following: true }, select: { userId: true } });
    recipients = follows.map((f) => f.userId);
  } else {
    recipients = await friendIds(post.userId);
    if (post.privacy === "public") {
      const followers = await prisma.follow.findMany({ where: { followingId: post.userId }, select: { followerId: true } });
      recipients.push(...followers.map((f) => f.followerId));
    }
  }
  recipients = [...new Set(recipients)].filter((r) => r !== post.userId).slice(0, 5000);
  if (!recipients.length) return;
  const author = await loadActor(post.userId);
  await publish(recipients.map(userChannel), "feed:new", { postId: post.id, groupId: post.groupId, pageId: post.pageId, author });
}

/** Navbar counters (also used by GET /api/me/badges). */
export async function badges(uid: string) {
  const [notifications, parts, friendRequests] = await Promise.all([
    prisma.notification.count({ where: { userId: uid, isRead: false } }),
    prisma.conversationParticipant.findMany({
      where: { userId: uid },
      select: { lastReadAt: true, conversation: { select: { messages: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true, senderId: true } } } } },
    }),
    prisma.friendship.count({ where: { receiverId: uid, status: "pending" } }),
  ]);
  const unreadMessages = parts.filter((p) => {
    const m = p.conversation.messages[0];
    return m && m.senderId !== uid && m.createdAt > p.lastReadAt;
  }).length;
  return { notifications, unreadMessages, friendRequests };
}
