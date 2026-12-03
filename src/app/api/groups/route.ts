import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, query } from "@/lib/api";
import { groupSchema } from "@/lib/validation";

const listQuery = z.object({ tab: z.enum(["mine", "discover", "all"]).default("all") });

/** GET ?tab=mine | discover | all */
export const GET = route(async ({ req, userId: uid }) => {
  const { tab } = query(req, listQuery);
  const where =
    tab === "mine" ? { members: { some: { userId: uid, status: "active" } } }
    : tab === "discover" ? { members: { none: { userId: uid, status: "active" } } }
    : {};
  const groups = await prisma.group.findMany({
    where,
    include: {
      _count: { select: { members: { where: { status: "active" } }, posts: true } },
      members: { where: { userId: uid }, select: { role: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return groups.map(({ members, _count, ...g }) => ({ ...g, memberCount: _count.members, postCount: _count.posts, membership: members[0] ?? null }));
});

export const POST = route(async ({ req, userId }) => {
  const b = await body(req, groupSchema);
  return prisma.group.create({
    data: { ...b, coverUrl: b.coverUrl ?? null, ownerId: userId, members: { create: { userId, role: "admin" } } },
  });
});
