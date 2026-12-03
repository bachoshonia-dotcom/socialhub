import "server-only";
import { prisma } from "./prisma";
import { forbidden, notFound } from "./api";

/** Author, or an admin of the group the post is in, may delete. */
export async function deletePost(uid: string, id: string) {
  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) throw notFound("Post not found");
  let allowed = post.userId === uid;
  if (!allowed && post.groupId) {
    const m = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: post.groupId, userId: uid } } });
    allowed = m?.role === "admin" && m.status === "active";
  }
  if (!allowed && post.pageId) {
    allowed = (await prisma.page.findUnique({ where: { id: post.pageId } }))?.ownerId === uid;
  }
  if (!allowed) throw forbidden();
  await prisma.post.delete({ where: { id } });
}
