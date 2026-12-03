import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, query } from "@/lib/api";
import { pageSchema } from "@/lib/validation";

const listQuery = z.object({ tab: z.enum(["all", "mine", "following"]).default("all") });

/** GET ?tab=all|mine|following */
export const GET = route(async ({ req, userId: uid }) => {
  const { tab } = query(req, listQuery);
  const pages = await prisma.page.findMany({
    where: tab === "mine" ? { ownerId: uid } : tab === "following" ? { follows: { some: { userId: uid, following: true } } } : {},
    include: { _count: { select: { follows: { where: { following: true } } } }, follows: { where: { userId: uid } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const likeCounts = await prisma.pageFollow.groupBy({ by: ["pageId"], where: { liked: true, pageId: { in: pages.map((p) => p.id) } }, _count: true });
  return pages.map(({ _count, follows, ...p }) => ({
    ...p,
    followerCount: _count.follows,
    likeCount: likeCounts.find((l) => l.pageId === p.id)?._count ?? 0,
    following: follows[0]?.following ?? false,
    liked: follows[0]?.liked ?? false,
    isOwner: p.ownerId === uid,
  }));
});

export const POST = route(async ({ req, userId }) => {
  const b = await body(req, pageSchema);
  return prisma.page.create({ data: { ...b, avatarUrl: b.avatarUrl ?? null, coverUrl: b.coverUrl ?? null, ownerId: userId } });
});
