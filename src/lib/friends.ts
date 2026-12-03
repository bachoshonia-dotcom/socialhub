import "server-only";
import { prisma } from "./prisma";
import { badRequest, notFound, forbidden } from "./api";
import { notify } from "./notify";
import { publish, userChannel } from "./realtime";

/** Both sides refresh friend lists / request badges instantly. */
const changed = (a: string, b: string) => publish([userChannel(a), userChannel(b)], "friends", { users: [a, b] });

const between = (a: string, b: string) => ({
  OR: [{ requesterId: a, receiverId: b }, { requesterId: b, receiverId: a }],
});

async function assertOtherUser(uid: string, other: string) {
  if (uid === other) throw badRequest("That's you!");
  if (!(await prisma.user.findUnique({ where: { id: other }, select: { id: true } }))) throw notFound("User not found");
}

const follow = (followerId: string, followingId: string) =>
  prisma.follow.upsert({
    where: { followerId_followingId: { followerId, followingId } },
    create: { followerId, followingId },
    update: {},
  });

/** Send a friend request. If they already sent one to us, this accepts it. */
export async function sendRequest(uid: string, other: string) {
  await assertOtherUser(uid, other);
  const existing = await prisma.friendship.findFirst({ where: between(uid, other) });
  if (existing?.status === "blocked") throw forbidden("You can't add this person");
  if (existing?.status === "accepted") return { status: "FRIENDS" };
  if (existing?.requesterId === other) return acceptRequest(uid, other);
  if (existing) return { status: "REQUEST_SENT" };
  await prisma.friendship.create({ data: { requesterId: uid, receiverId: other } });
  await follow(uid, other);
  await notify({ userId: other, actorId: uid, type: "friend_request", link: `/profile/${uid}`, text: "sent you a friend request" });
  await changed(uid, other);
  return { status: "REQUEST_SENT" };
}

export async function cancelRequest(uid: string, other: string) {
  await prisma.friendship.deleteMany({ where: { requesterId: uid, receiverId: other, status: "pending" } });
  await changed(uid, other);
  return { status: "NONE" };
}

export async function acceptRequest(uid: string, other: string) {
  const r = await prisma.friendship.updateMany({
    where: { requesterId: other, receiverId: uid, status: "pending" },
    data: { status: "accepted" },
  });
  if (!r.count) throw notFound("No pending request from this user");
  await follow(uid, other);
  await notify({ userId: other, actorId: uid, type: "friend_accept", link: `/profile/${uid}`, text: "accepted your friend request" });
  await prisma.notification.updateMany({ where: { userId: uid, actorId: other, type: "friend_request" }, data: { isRead: true } });
  await changed(uid, other);
  return { status: "FRIENDS" };
}

export async function declineRequest(uid: string, other: string) {
  await prisma.friendship.deleteMany({ where: { requesterId: other, receiverId: uid, status: "pending" } });
  await changed(uid, other);
  return { status: "NONE" };
}

export async function unfriend(uid: string, other: string) {
  await prisma.$transaction([
    prisma.friendship.deleteMany({ where: { ...between(uid, other), status: "accepted" } }),
    prisma.follow.deleteMany({ where: { followerId: uid, followingId: other } }),
  ]);
  await changed(uid, other);
  return { status: "NONE" };
}

/** Blocking replaces any friendship row with status = 'blocked' (requester = the blocker). */
export async function block(uid: string, other: string) {
  await assertOtherUser(uid, other);
  const existing = await prisma.friendship.findFirst({ where: between(uid, other) });
  if (existing?.status === "blocked" && existing.requesterId === other) return { status: "BLOCKED" }; // they blocked us already
  await prisma.$transaction([
    prisma.friendship.deleteMany({ where: between(uid, other) }),
    prisma.friendship.create({ data: { requesterId: uid, receiverId: other, status: "blocked" } }),
    prisma.follow.deleteMany({ where: { OR: [{ followerId: uid, followingId: other }, { followerId: other, followingId: uid }] } }),
  ]);
  await changed(uid, other);
  return { status: "BLOCKED" };
}

export async function unblock(uid: string, other: string) {
  await prisma.friendship.deleteMany({ where: { requesterId: uid, receiverId: other, status: "blocked" } });
  await changed(uid, other);
  return { status: "NONE" };
}

export async function followUser(uid: string, other: string) {
  await assertOtherUser(uid, other);
  const f = await prisma.friendship.findFirst({ where: { ...between(uid, other), status: "blocked" } });
  if (f) throw forbidden("You can't follow this person");
  await follow(uid, other);
  await notify({ userId: other, actorId: uid, type: "follow", link: `/profile/${uid}`, text: "started following you" });
  return { following: true };
}

export async function unfollowUser(uid: string, other: string) {
  await prisma.follow.deleteMany({ where: { followerId: uid, followingId: other } });
  return { following: false };
}
