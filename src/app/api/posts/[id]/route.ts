import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, forbidden } from "@/lib/api";
import { updatePostSchema } from "@/lib/validation";
import { assertCanViewPost, viewer } from "@/lib/privacy";
import { postInclude, shapePosts } from "@/lib/queries";
import { deletePost } from "@/lib/posts";

type P = { id: string };

export const GET = route<P>(async ({ params, userId }) => {
  const id = uuidParam(params.id);
  await assertCanViewPost(userId, id);
  const post = await prisma.post.findUniqueOrThrow({ where: { id }, include: postInclude(userId) });
  return (await shapePosts([post], await viewer(userId)))[0];
});

export const PATCH = route<P>(async ({ req, params, userId }) => {
  const id = uuidParam(params.id);
  const post = await assertCanViewPost(userId, id);
  if (post.userId !== userId) throw forbidden();
  const b = await body(req, updatePostSchema);
  const updated = await prisma.post.update({
    where: { id },
    data: {
      content: b.content,
      feeling: b.feeling,
      location: b.location,
      ...(b.mediaUrls ? { mediaUrls: b.mediaUrls, mediaType: b.mediaUrls.length ? post.mediaType === "video" ? "video" : "image" : "text" } : {}),
      ...(b.privacy && !post.groupId && !post.pageId ? { privacy: b.privacy } : {}),
    },
    include: postInclude(userId),
  });
  return (await shapePosts([updated], await viewer(userId)))[0];
});

export const DELETE = route<P>(async ({ params, userId }) => {
  await deletePost(userId, uuidParam(params.id));
  return { ok: true };
});
