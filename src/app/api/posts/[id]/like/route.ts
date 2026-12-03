import { prisma } from "@/lib/prisma";
import { route, body, uuidParam } from "@/lib/api";
import { likeSchema } from "@/lib/validation";
import { assertCanViewPost } from "@/lib/privacy";
import { notify } from "@/lib/notify";
import { reactionMeta } from "@/lib/constants";

type P = { id: string };

/** POST { reactionType } — like / react (or change reaction). */
export const POST = route<P>(async ({ req, params, userId }) => {
  const post = await assertCanViewPost(userId, uuidParam(params.id));
  const { reactionType } = await body(req, likeSchema);
  const existing = await prisma.like.findUnique({ where: { userId_postId: { userId, postId: post.id } } });
  await prisma.like.upsert({
    where: { userId_postId: { userId, postId: post.id } },
    create: { userId, postId: post.id, reactionType },
    update: { reactionType },
  });
  if (!existing)
    await notify({ userId: post.userId, actorId: userId, type: "reaction", postId: post.id, link: `/post/${post.id}`, text: `reacted ${reactionMeta(reactionType)?.emoji} to your post` });
  const likesCount = (await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { likesCount: true } })).likesCount;
  return { reactionType, likesCount };
});

/** DELETE — remove my like / reaction. */
export const DELETE = route<P>(async ({ params, userId }) => {
  const post = await assertCanViewPost(userId, uuidParam(params.id));
  await prisma.like.deleteMany({ where: { userId, postId: post.id } });
  const likesCount = (await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { likesCount: true } })).likesCount;
  return { reactionType: null, likesCount };
});
