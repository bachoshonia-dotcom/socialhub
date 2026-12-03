import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { adminListQuery } from "@/lib/validation";

const PAGE = 25;

/** GET ?q=&cursor= — every user (newest first), searchable by name or email. */
export const GET = route(async ({ req, userId }) => {
  await requireAdmin(userId);
  const { q, cursor } = adminListQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  const where = q
    ? { OR: [{ email: { contains: q, mode: "insensitive" as const } }, { firstName: { contains: q, mode: "insensitive" as const } }, { lastName: { contains: q, mode: "insensitive" as const } }] }
    : {};
  const rows = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    select: {
      id: true, name: true, email: true, avatarUrl: true, createdAt: true, lastActiveAt: true, isAdmin: true, bannedAt: true, onboarded: true,
      _count: { select: { posts: true, reports: true } },
    },
  });
  const total = await prisma.user.count({ where });
  return { items: rows.slice(0, PAGE), nextCursor: rows.length > PAGE ? rows[PAGE - 1].id : null, total };
});
