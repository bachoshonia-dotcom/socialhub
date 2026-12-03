import "server-only";
import { prisma } from "./prisma";
import { getUserId } from "./auth";
import { ApiError, notFound } from "./api";

/**
 * Admin guard. Checked against the database on every request (the JWT carries no admin claim,
 * so revoking admin rights is instant). Non-admins get a 404, not a 403: the panel doesn't advertise itself.
 */
export async function requireAdmin(userId?: string | null) {
  const uid = userId ?? (await getUserId());
  if (!uid) throw new ApiError(401, "You need to log in");
  const me = await prisma.user.findUnique({ where: { id: uid }, select: { isAdmin: true } });
  if (!me?.isAdmin) throw notFound();
  return uid;
}

export async function isAdmin(userId: string | null) {
  if (!userId) return false;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  return !!me?.isAdmin;
}

type DayRow = { day: Date; count: bigint };

/** Daily counts for the last `days` days (zero-filled), oldest first. */
async function daily(table: "users" | "posts" | "comments", days: number) {
  const rows = await prisma.$queryRawUnsafe<DayRow[]>(
    `SELECT d::date AS day, count(t.id) AS count
       FROM generate_series(current_date - ($1::int - 1), current_date, interval '1 day') d
       LEFT JOIN ${table} t ON t.created_at >= d AND t.created_at < d + interval '1 day'
      GROUP BY d ORDER BY d`,
    days,
  );
  return rows.map((r) => ({ day: r.day.toISOString().slice(0, 10), count: Number(r.count) }));
}

export async function adminStats(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  const dayAgo = new Date(Date.now() - 86_400_000);
  const [users, posts, comments, openReports, activeToday, newUsers, newPosts, bannedUsers, usersSeries, postsSeries, commentsSeries] = await Promise.all([
    prisma.user.count(),
    prisma.post.count(),
    prisma.comment.count(),
    prisma.report.count({ where: { status: "open" } }),
    prisma.user.count({ where: { lastActiveAt: { gte: dayAgo } } }),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.post.count({ where: { createdAt: { gte: since } } }),
    prisma.user.count({ where: { bannedAt: { not: null } } }),
    daily("users", days),
    daily("posts", days),
    daily("comments", days),
  ]);
  return {
    totals: { users, posts, comments, openReports, activeToday, newUsers, newPosts, bannedUsers },
    series: usersSeries.map((u, i) => ({ day: u.day, users: u.count, posts: postsSeries[i].count, comments: commentsSeries[i].count })),
    days,
  };
}

/** Deletes a post as a moderator: its open reports become "resolved" history (post_id is set null by the FK). */
export async function removePostAsAdmin(postId: string, adminId: string) {
  await prisma.$transaction([
    prisma.report.updateMany({ where: { postId, status: "open" }, data: { status: "resolved", resolvedAt: new Date(), resolvedById: adminId } }),
    prisma.post.delete({ where: { id: postId } }),
  ]);
}
