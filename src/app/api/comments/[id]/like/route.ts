import { prisma } from "@/lib/prisma";
import { route, uuidParam, notFound } from "@/lib/api";
import { assertCanViewPost } from "@/lib/privacy";
import { notify } from "@/lib/notify";

/** POST — toggle like on a comment (stored in `likes` with comment_id). */
export const POST = route<{ id: string }>(async ({ params, userId }) => {
  const c = await prisma.comment.findUnique({ where: { id: uuidParam(params.id) } });
  if (!c) throw notFound();
  await assertCanViewPost(userId, c.postId);
  const key = { userId_commentId: { userId, commentId: c.id } };
  const existing = await prisma.like.findUnique({ where: key });
  if (existing) await prisma.like.delete({ where: key });
  else {
    await prisma.like.create({ data: { userId, commentId: c.id } });
    await notify({ userId: c.userId, actorId: userId, type: "comment_like", postId: c.postId, link: `/post/${c.postId}`, text: "liked your comment" });
  }
  return { liked: !existing };
});
