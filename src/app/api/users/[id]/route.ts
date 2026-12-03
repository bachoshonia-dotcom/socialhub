import { prisma } from "@/lib/prisma";
import { route, uuidParam, notFound } from "@/lib/api";
import { friendIds, relationship, viewer, visiblePostsWhere } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";

export const GET = route<{ id: string }>(async ({ params, userId: uid }) => {
  const id = uuidParam(params.id);
  const rel = await relationship(uid, id);
  // a user who blocked me doesn't exist from my point of view
  if (rel.blocked && !rel.blockedByMe) throw notFound("This content isn't available");
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, firstName: true, lastName: true, avatarUrl: true, coverUrl: true, bio: true, city: true,
      hometown: true, job: true, education: true, relationship: true, birthday: true, createdAt: true, lastActiveAt: true,
      _count: { select: { followers: true, following: true } },
    },
  });
  if (!user) throw notFound("User not found");
  const v = await viewer(uid);
  const [theirFriends, photos] = await Promise.all([
    friendIds(user.id),
    prisma.post.findMany({
      where: { AND: [{ userId: user.id, mediaType: "image", groupId: null }, visiblePostsWhere(v)] },
      select: { id: true, mediaUrls: true },
      orderBy: { createdAt: "desc" },
      take: 9,
    }),
  ]);
  const visibleFriendIds = theirFriends.filter((f) => !v.blocked.includes(f));
  const friends = await prisma.user.findMany({ where: { id: { in: visibleFriendIds } }, select: userSelect, take: 9 });
  return {
    ...user,
    friendship: rel.status,
    following: rel.following,
    blocked: rel.blockedByMe,
    friendCount: visibleFriendIds.length,
    mutualCount: user.id === uid ? 0 : visibleFriendIds.filter((f) => v.friends.includes(f)).length,
    friendsPreview: friends,
    photos: photos.flatMap((p) => p.mediaUrls.map((src) => ({ src, postId: p.id }))).slice(0, 9),
  };
});
