import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, badRequest } from "@/lib/api";
import { commentSchema } from "@/lib/validation";
import { assertCanViewPost, viewer } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";
import { notify } from "@/lib/notify";

type P = { id: string };
export type CommentDTO = {
  id: string; content: string; createdAt: Date; parentId: string | null; postId: string;
  author: { id: string; name: string; avatarUrl: string | null };
  likeCount: number; likedByMe: boolean; replies: CommentDTO[];
};

/** GET — threaded comments of a post the viewer can see (comments by blocked users are hidden). */
export const GET = route<P>(async ({ params, userId }) => {
  const post = await assertCanViewPost(userId, uuidParam(params.id));
  const v = await viewer(userId);
  const rows = await prisma.comment.findMany({
    where: { postId: post.id, userId: { notIn: v.blocked } },
    orderBy: { createdAt: "asc" },
    include: { author: { select: userSelect }, _count: { select: { likes: true } }, likes: { where: { userId }, select: { id: true } } },
    take: 1000,
  });
  const map = new Map<string, CommentDTO>();
  for (const c of rows) {
    map.set(c.id, {
      id: c.id, content: c.content, createdAt: c.createdAt, parentId: c.parentId, postId: c.postId,
      author: c.author as CommentDTO["author"], likeCount: c._count.likes, likedByMe: c.likes.length > 0, replies: [],
    });
  }
  const roots: CommentDTO[] = [];
  map.forEach((c) => {
    if (c.parentId && map.has(c.parentId)) map.get(c.parentId)!.replies.push(c);
    else roots.push(c);
  });
  return roots;
});

/** POST { content, parentId? } */
export const POST = route<P>(async ({ req, params, userId }) => {
  const post = await assertCanViewPost(userId, uuidParam(params.id));
  const { content, parentId } = await body(req, commentSchema);
  const parent = parentId ? await prisma.comment.findUnique({ where: { id: parentId } }) : null;
  if (parentId && parent?.postId !== post.id) throw badRequest("Parent comment not found on this post");
  const comment = await prisma.comment.create({
    data: { postId: post.id, userId, content, parentId: parent?.id ?? null },
    include: { author: { select: userSelect } },
  });
  const snippet = content.length > 40 ? content.slice(0, 40) + "…" : content;
  if (parent && parent.userId !== post.userId)
    await notify({ userId: parent.userId, actorId: userId, type: "reply", postId: post.id, link: `/post/${post.id}`, text: `replied to your comment: "${snippet}"` });
  await notify({ userId: post.userId, actorId: userId, type: parent ? "reply" : "comment", postId: post.id, link: `/post/${post.id}`, text: `commented on your post: "${snippet}"` });
  return { ...comment, likeCount: 0, likedByMe: false, replies: [] };
});
