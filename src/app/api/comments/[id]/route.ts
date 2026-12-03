import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, forbidden, notFound } from "@/lib/api";

type P = { id: string };
const schema = z.object({ content: z.string().trim().min(1).max(5000) });

export const PATCH = route<P>(async ({ req, params, userId }) => {
  const c = await prisma.comment.findUnique({ where: { id: uuidParam(params.id) } });
  if (!c) throw notFound();
  if (c.userId !== userId) throw forbidden();
  const { content } = await body(req, schema);
  await prisma.comment.update({ where: { id: c.id }, data: { content } });
  return { ok: true };
});

/** The comment author or the post author may delete. */
export const DELETE = route<P>(async ({ params, userId }) => {
  const c = await prisma.comment.findUnique({ where: { id: uuidParam(params.id) }, include: { post: { select: { userId: true } } } });
  if (!c) throw notFound();
  if (c.userId !== userId && c.post.userId !== userId) throw forbidden();
  await prisma.comment.delete({ where: { id: c.id } });
  return { ok: true };
});
