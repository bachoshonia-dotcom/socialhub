import { prisma } from "@/lib/prisma";
import { route, uuidParam, notFound, forbidden } from "@/lib/api";
import { userSelect } from "@/lib/queries";

/** GET ?status=active|pending — pending list is admins only; private group members are members only. */
export const GET = route<{ id: string }>(async ({ req, params, userId: uid }) => {
  const id = uuidParam(params.id);
  const status = new URL(req.url).searchParams.get("status") === "pending" ? "pending" : "active";
  const group = await prisma.group.findUnique({ where: { id } });
  if (!group) throw notFound();
  const me = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: id, userId: uid } } });
  if (status === "pending" && !(me?.role === "admin" && me.status === "active")) throw forbidden("Admins only");
  if (group.privacy === "private" && me?.status !== "active") throw forbidden("This group is private");
  const members = await prisma.groupMember.findMany({
    where: { groupId: id, status },
    include: { user: { select: { ...userSelect, city: true, job: true } } },
    orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
  });
  return members.map((m) => ({ ...m.user, role: m.role, status: m.status, joinedAt: m.joinedAt }));
});
