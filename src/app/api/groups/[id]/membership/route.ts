import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, notFound, forbidden, badRequest } from "@/lib/api";
import { groupMembershipSchema } from "@/lib/validation";
import { notify } from "@/lib/notify";

/** POST { action: join | leave | approve | reject | promote | demote | remove, userId? } */
export const POST = route<{ id: string }>(async ({ req, params, userId: uid }) => {
  const group = await prisma.group.findUnique({ where: { id: uuidParam(params.id) } });
  if (!group) throw notFound();
  const { action, userId } = await body(req, groupMembershipSchema);
  const me = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: group.id, userId: uid } } });

  if (action === "join") {
    if (me) return { status: me.status };
    const status = group.privacy === "private" ? "pending" : "active";
    await prisma.groupMember.create({ data: { groupId: group.id, userId: uid, status } });
    const admins = await prisma.groupMember.findMany({ where: { groupId: group.id, role: "admin", status: "active" } });
    for (const a of admins)
      await notify({
        userId: a.userId, actorId: uid, type: "group_join",
        link: `/groups/${group.id}${status === "pending" ? "?tab=admin" : ""}`,
        text: status === "pending" ? `requested to join ${group.name}` : `joined ${group.name}`,
      });
    return { status };
  }
  if (action === "leave") {
    if (!me) return { ok: true };
    if (me.role === "admin") {
      const otherAdmins = await prisma.groupMember.count({ where: { groupId: group.id, role: "admin", status: "active", userId: { not: uid } } });
      if (!otherAdmins) throw badRequest("Make someone else an admin before leaving");
    }
    await prisma.groupMember.delete({ where: { groupId_userId: { groupId: group.id, userId: uid } } });
    return { ok: true };
  }

  if (!(me?.role === "admin" && me.status === "active")) throw forbidden("Admins only");
  if (!userId) throw badRequest("userId required");
  if (userId === uid) throw badRequest("Use leave instead");
  const key = { groupId_userId: { groupId: group.id, userId } };
  switch (action) {
    case "approve":
      await prisma.groupMember.update({ where: key, data: { status: "active" } });
      await notify({ userId, actorId: uid, type: "group_join", link: `/groups/${group.id}`, text: `approved your request to join ${group.name}` });
      break;
    case "reject":
    case "remove":
      if (userId === group.ownerId) throw forbidden("The group owner can't be removed");
      await prisma.groupMember.delete({ where: key });
      break;
    case "promote":
      await prisma.groupMember.update({ where: key, data: { role: "admin" } });
      break;
    case "demote":
      if (userId === group.ownerId) throw forbidden("The group owner is always an admin");
      await prisma.groupMember.update({ where: key, data: { role: "member" } });
      break;
  }
  return { ok: true };
});
