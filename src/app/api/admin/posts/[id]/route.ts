import { prisma } from "@/lib/prisma";
import { route, uuidParam } from "@/lib/api";
import { requireAdmin, removePostAsAdmin } from "@/lib/admin";

/** DELETE — remove a post (open reports on it are marked resolved and kept as history). */
export const DELETE = route<{ id: string }>(async ({ params, userId }) => {
  const admin = await requireAdmin(userId);
  const id = uuidParam(params.id);
  await prisma.post.findUniqueOrThrow({ where: { id }, select: { id: true } });
  await removePostAsAdmin(id, admin);
  return { ok: true };
});
