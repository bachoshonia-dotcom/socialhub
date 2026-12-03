import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { route, body, query, forbidden, notFound, badRequest } from "@/lib/api";
import { feedQuery, createPostSchema, uuid } from "@/lib/validation";
import { viewer, visiblePostsWhere, assertCanViewPost } from "@/lib/privacy";
import { postInclude, shapePosts } from "@/lib/queries";
import { notify } from "@/lib/notify";
import { deletePost } from "@/lib/posts";
import { announcePost } from "@/lib/live";

/** GET /api/posts?cursor=&limit=&type=feed|saved|reels|memories|photos|videos|groups&userId=&groupId=&pageId= */
export const GET = route(async ({ req, userId: uid }) => {
  const q = query(req, feedQuery);
  const v = await viewer(uid);
  // privacy filter first — every branch below only narrows it further
  const and: Prisma.PostWhereInput[] = [visiblePostsWhere(v)];

  if (q.groupId) {
    const group = await prisma.group.findUnique({ where: { id: q.groupId } });
    if (!group) throw notFound("Group not found");
    if (group.privacy === "private" && !v.groups.includes(group.id)) throw forbidden("This group is private");
    and.push({ groupId: q.groupId });
  } else if (q.pageId) {
    and.push({ pageId: q.pageId });
  } else if (q.userId) {
    and.push({ userId: q.userId, groupId: null, pageId: null });
    if (q.type === "photos") and.push({ mediaType: "image" });
    if (q.type === "videos") and.push({ mediaType: "video" });
  } else if (q.type === "saved") {
    and.push({ saved: { some: { userId: uid } } });
  } else if (q.type === "groups") {
    and.push({ groupId: { in: v.groups } });
  } else if (q.type === "reels") {
    and.push({ mediaType: "video" });
  } else if (q.type === "memories") {
    and.push({ userId: uid, createdAt: { lt: new Date(Date.now() - 300 * 86400_000) } });
  } else {
    // Home feed: me, friends, people I follow, my groups, pages I follow. Falls back to all visible public posts
    // for brand-new accounts so the feed isn't empty.
    const [following, pages, hidden] = await Promise.all([
      prisma.follow.findMany({ where: { followerId: uid }, select: { followingId: true } }),
      prisma.pageFollow.findMany({ where: { userId: uid, following: true }, select: { pageId: true } }),
      prisma.hiddenPost.findMany({ where: { userId: uid }, select: { postId: true } }),
    ]);
    and.push({ id: { notIn: hidden.map((h) => h.postId) } });
    if (v.friends.length + following.length + v.groups.length + pages.length > 0) {
      and.push({
        OR: [
          { userId: { in: [uid, ...v.friends, ...following.map((f) => f.followingId)] }, groupId: null, pageId: null },
          { groupId: { in: v.groups } },
          { pageId: { in: pages.map((p) => p.pageId) } },
        ],
      });
    }
  }

  const posts = await prisma.post.findMany({
    where: { AND: and },
    include: postInclude(uid),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
  });
  const hasMore = posts.length > q.limit;
  const items = await shapePosts(posts.slice(0, q.limit), v);
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
});

/** POST /api/posts — create a post */
export const POST = route(async ({ req, userId: uid }) => {
  const b = await body(req, createPostSchema);
  if (b.groupId) {
    const m = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: b.groupId, userId: uid } } });
    if (m?.status !== "active") throw forbidden("Join the group to post");
  }
  if (b.pageId) {
    const page = await prisma.page.findUnique({ where: { id: b.pageId } });
    if (page?.ownerId !== uid) throw forbidden("Only the page owner can post");
  }
  let sharedAuthor: string | null = null;
  if (b.sharedPostId) {
    const shared = await assertCanViewPost(uid, b.sharedPostId);
    if (shared.privacy !== "public" && shared.userId !== uid) throw badRequest("Only public posts can be shared");
    sharedAuthor = shared.userId;
  }
  const isVideo = b.mediaUrls.length > 0 && /\.(mp4|webm|mov)$|\/video\/upload\//i.test(b.mediaUrls[0]);
  const v = await viewer(uid);
  // only friends can be tagged
  const tagged = [...new Set(b.taggedIds)].filter((t) => t !== uid && v.friends.includes(t));

  const post = await prisma.post.create({
    data: {
      userId: uid,
      content: b.content,
      mediaUrls: isVideo ? b.mediaUrls.slice(0, 1) : b.mediaUrls,
      mediaType: isVideo ? "video" : b.mediaUrls.length ? "image" : "text",
      feeling: b.feeling,
      location: b.location,
      // group / page posts inherit the visibility of the group / page
      privacy: b.groupId || b.pageId ? "public" : b.privacy,
      groupId: b.groupId ?? null,
      pageId: b.pageId ?? null,
      sharedPostId: b.sharedPostId ?? null,
      tags: { create: tagged.map((userId) => ({ userId })) },
    },
    include: postInclude(uid),
  });
  for (const t of tagged)
    await notify({ userId: t, actorId: uid, type: "tag", postId: post.id, link: `/post/${post.id}`, text: "tagged you in a post" });
  if (sharedAuthor)
    await notify({ userId: sharedAuthor, actorId: uid, type: "share", postId: b.sharedPostId, link: `/post/${post.id}`, text: "shared your post" });
  await announcePost(post);
  return (await shapePosts([post], v))[0];
});

/** DELETE /api/posts?id=<uuid> — same as DELETE /api/posts/[id] */
export const DELETE = route(async ({ req, userId }) => {
  const id = uuid.parse(new URL(req.url).searchParams.get("id"));
  await deletePost(userId, id);
  return { ok: true };
});
