import { prisma } from "@/lib/prisma";
import { route, body, badRequest, uuidParam } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { adminUserActionSchema } from "@/lib/validation";
import { goOffline } from "@/lib/live";

/** PATCH { action: ban | unban | make_admin | remove_admin } */
export const PATCH = route<{ id: string }>(async ({ req, params, userId }) => {
  await requireAdmin(userId);
  const id = uuidParam(params.id);
  const { action } = await body(req, adminUserActionSchema);
  if (id === userId && (action === "ban" || action === "remove_admin")) throw badRequest("You can't do that to your own account");
  await prisma.user.findUniqueOrThrow({ where: { id }, select: { id: true } });

  switch (action) {
    case "ban":
      // bumping the token version revokes every session (web cookies and mobile tokens) immediately
      await prisma.$transaction([
        prisma.user.update({ where: { id }, data: { bannedAt: new Date(), isAdmin: false, tokenVersion: { increment: 1 } } }),
        prisma.pushToken.deleteMany({ where: { userId: id } }),
      ]);
      await goOffline(id).catch(() => {});
      break;
    case "unban":
      await prisma.user.update({ where: { id }, data: { bannedAt: null } });
      break;
    case "make_admin":
      await prisma.user.update({ where: { id, bannedAt: null }, data: { isAdmin: true } });
      break;
    case "remove_admin":
      await prisma.user.update({ where: { id }, data: { isAdmin: false } });
      break;
  }
  return prisma.user.findUniqueOrThrow({ where: { id }, select: { id: true, isAdmin: true, bannedAt: true } });
});
