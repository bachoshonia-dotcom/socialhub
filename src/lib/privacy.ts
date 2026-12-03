import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { forbidden, notFound } from "./api";

/**
 * App-layer mirror of the RLS policy `app_private.can_view_post` (see the supabase_security migration).
 * The Next.js server talks to Postgres as the table owner, so every query that returns posts MUST go
 * through `visiblePostsWhere` / `assertCanViewPost`. RLS protects any direct (Data API / supabase-js) access.
 */
export type Viewer = { uid: string; friends: string[]; blocked: string[]; groups: string[] };

export async function friendIds(uid: string) {
  const rows = await prisma.friendship.findMany({
    where: { status: "accepted", OR: [{ requesterId: uid }, { receiverId: uid }] },
    select: { requesterId: true, receiverId: true },
  });
  return rows.map((r) => (r.requesterId === uid ? r.receiverId : r.requesterId));
}

/** Users that blocked `uid` or were blocked by `uid` (friendships.status = 'blocked', requester = blocker). */
export async function blockedIds(uid: string) {
  const rows = await prisma.friendship.findMany({
    where: { status: "blocked", OR: [{ requesterId: uid }, { receiverId: uid }] },
    select: { requesterId: true, receiverId: true },
  });
  return rows.map((r) => (r.requesterId === uid ? r.receiverId : r.requesterId));
}

export const viewer = cache(async (uid: string): Promise<Viewer> => {
  const [friends, blocked, groups] = await Promise.all([
    friendIds(uid),
    blockedIds(uid),
    prisma.groupMember.findMany({ where: { userId: uid, status: "active" }, select: { groupId: true } }),
  ]);
  return { uid, friends, blocked, groups: groups.map((g) => g.groupId) };
});

export function visiblePostsWhere(v: Viewer): Prisma.PostWhereInput {
  return {
    OR: [
      { userId: v.uid },
      {
        userId: { notIn: v.blocked },
        OR: [{ privacy: "public" }, { privacy: "friends", userId: { in: v.friends } }],
        AND: [{ OR: [{ groupId: null }, { group: { privacy: "public" } }, { groupId: { in: v.groups } }] }],
      },
    ],
  };
}

/** In-memory equivalent of visiblePostsWhere, for already-loaded posts (e.g. a shared post). */
export function canSee(
  v: Viewer,
  p: { userId: string; privacy: string; groupId: string | null; group?: { privacy: string } | null },
) {
  if (p.userId === v.uid) return true;
  if (v.blocked.includes(p.userId)) return false;
  if (p.privacy === "only_me") return false;
  if (p.privacy === "friends" && !v.friends.includes(p.userId)) return false;
  if (p.groupId && p.group?.privacy !== "public" && !v.groups.includes(p.groupId)) return false;
  return true;
}

/** Loads a post the viewer is allowed to see, or throws 404 (never leaks existence of hidden posts). */
export async function assertCanViewPost(uid: string, postId: string) {
  const post = await prisma.post.findFirst({ where: { AND: [{ id: postId }, visiblePostsWhere(await viewer(uid))] } });
  if (!post) throw notFound("Post not found");
  return post;
}

export async function assertNotBlocked(uid: string, other: string) {
  if ((await blockedIds(uid)).includes(other)) throw forbidden("You can't interact with this user");
}

export type Relationship = "SELF" | "FRIENDS" | "REQUEST_SENT" | "REQUEST_RECEIVED" | "BLOCKED" | "NONE";

export async function relationship(uid: string, other: string) {
  if (uid === other) return { status: "SELF" as Relationship, following: false, blocked: false, blockedByMe: false };
  const [f, follow] = await Promise.all([
    prisma.friendship.findFirst({
      where: { OR: [{ requesterId: uid, receiverId: other }, { requesterId: other, receiverId: uid }] },
    }),
    prisma.follow.findUnique({ where: { followerId_followingId: { followerId: uid, followingId: other } } }),
  ]);
  let status: Relationship = "NONE";
  if (f?.status === "blocked") status = "BLOCKED";
  else if (f?.status === "accepted") status = "FRIENDS";
  else if (f) status = f.requesterId === uid ? "REQUEST_SENT" : "REQUEST_RECEIVED";
  return {
    status,
    following: !!follow,
    blocked: f?.status === "blocked",
    blockedByMe: f?.status === "blocked" && f.requesterId === uid,
  };
}
