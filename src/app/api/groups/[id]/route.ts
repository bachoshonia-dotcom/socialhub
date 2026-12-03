import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, notFound, forbidden } from "@/lib/api";
import { groupSchema } from "@/lib/validation";
import { userSelect } from "@/lib/queries";

type P = { id: string };

async function assertAdmin(groupId: string, uid: string) {
  const m = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: uid } } });
  if (!(m?.role === "admin" && m.status === "active")) throw forbidden("Admins only");
}

export const GET = route<P>(async ({ params, userId: uid }) => {
  const group = await prisma.group.findUnique({
    where: { id: uuidParam(params.id) },
    include: {
      owner: { select: userSelect },
      _count: { select: { members: { where: { status: "active" } }, posts: true } },
      members: { where: { status: "active" }, include: { user: { select: userSelect } }, take: 8, orderBy: { joinedAt: "asc" } },
    },
  });
  if (!group) throw notFound("Group not found");
  const membership = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: group.id, userId: uid } } });
  const isMember = membership?.status === "active";
  const pendingCount = membership?.role === "admin" ? await prisma.groupMember.count({ where: { groupId: group.id, status: "pending" } }) : 0;
  const { _count, members, ...rest } = group;
  return {
    ...rest,
    memberCount: _count.members,
    postCount: _count.posts,
    // member list of a private group is only visible to its members
    membersPreview: group.privacy === "public" || isMember ? members.map((m) => m.user) : [],
    membership: membership ? { role: membership.role, status: membership.status } : null,
    pendingCount,
  };
});

export const PATCH = route<P>(async ({ req, params, userId }) => {
  const id = uuidParam(params.id);
  await assertAdmin(id, userId);
  const b = await body(req, groupSchema.partial());
  return prisma.group.update({ where: { id }, data: b });
});

export const DELETE = route<P>(async ({ params, userId }) => {
  const id = uuidParam(params.id);
  await assertAdmin(id, userId);
  await prisma.group.delete({ where: { id } });
  return { ok: true };
});
