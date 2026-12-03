import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { adminListQuery } from "@/lib/validation";

const PAGE = 20;

/** GET ?q=&cursor= — all posts for moderation (newest first), with author, engagement and open-report count. */
export const GET = route(async ({ req, userId }) => {
  await requireAdmin(userId);
  const { q, cursor } = adminListQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  const where = q ? { content: { contains: q, mode: "insensitive" as const } } : {};
  const rows = await prisma.post.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    select: {
      id: true, content: true, mediaUrls: true, privacy: true, createdAt: true, likesCount: true, commentsCount: true,
      author: { select: { id: true, name: true, avatarUrl: true } },
      group: { select: { id: true, name: true } },
      _count: { select: { reports: { where: { status: "open" } } } },
    },
  });
  return { items: rows.slice(0, PAGE), nextCursor: rows.length > PAGE ? rows[PAGE - 1].id : null };
});
