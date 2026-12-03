import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { adminListQuery } from "@/lib/validation";

const PAGE = 25;

/** GET ?status=open|resolved|dismissed|all&cursor= — user reports (oldest open first, so nothing waits forever). */
export const GET = route(async ({ req, userId }) => {
  await requireAdmin(userId);
  const { status = "open", cursor } = adminListQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  const rows = await prisma.report.findMany({
    where: status === "all" ? {} : { status },
    orderBy: [{ createdAt: status === "open" ? "asc" : "desc" }, { id: "asc" }],
    take: PAGE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    select: {
      id: true, reason: true, status: true, createdAt: true, resolvedAt: true, postExcerpt: true,
      user: { select: { id: true, name: true, avatarUrl: true } },
      resolvedBy: { select: { id: true, name: true } },
      post: { select: { id: true, content: true, mediaUrls: true, author: { select: { id: true, name: true, avatarUrl: true } }, _count: { select: { reports: { where: { status: "open" } } } } } },
    },
  });
  const counts = await prisma.report.groupBy({ by: ["status"], _count: true });
  return {
    items: rows.slice(0, PAGE),
    nextCursor: rows.length > PAGE ? rows[PAGE - 1].id : null,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
  };
});
