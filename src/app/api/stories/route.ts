import { prisma } from "@/lib/prisma";
import { route, body } from "@/lib/api";
import { storySchema } from "@/lib/validation";
import { viewer } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";

/**
 * GET — active stories of me + my friends, grouped by user.
 * Stories expire after 24h: expired rows are deleted here (lazy cleanup), by pg_cron on Supabase
 * and by the /api/cron/cleanup job.
 */
export const GET = route(async ({ userId: uid }) => {
  const now = new Date();
  await prisma.story.deleteMany({ where: { expiresAt: { lte: now } } });
  const v = await viewer(uid);
  const stories = await prisma.story.findMany({
    where: { expiresAt: { gt: now }, userId: { in: [uid, ...v.friends] } },
    include: { user: { select: userSelect }, views: { where: { userId: uid } }, _count: { select: { views: true } } },
    orderBy: { createdAt: "asc" },
  });
  type G = { user: (typeof stories)[number]["user"]; stories: unknown[]; allViewed: boolean; latest: number };
  const groups = new Map<string, G>();
  for (const s of stories) {
    const g = groups.get(s.userId) ?? { user: s.user, stories: [], allViewed: true, latest: 0 };
    const viewed = s.views.length > 0;
    g.stories.push({
      id: s.id, mediaUrl: s.mediaUrl, text: s.text, textColor: s.textColor, bgColor: s.bgColor, filter: s.filter,
      createdAt: s.createdAt, expiresAt: s.expiresAt, viewed, liked: s.views[0]?.liked ?? false,
      viewCount: s.userId === uid ? s._count.views : undefined,
    });
    if (!viewed && s.userId !== uid) g.allViewed = false;
    g.latest = Math.max(g.latest, s.createdAt.getTime());
    groups.set(s.userId, g);
  }
  return [...groups.values()].sort((a, b) => {
    if (a.user.id === uid) return -1;
    if (b.user.id === uid) return 1;
    if (a.allViewed !== b.allViewed) return a.allViewed ? 1 : -1;
    return b.latest - a.latest;
  });
});

/** POST — create a story; it expires 24h later. */
export const POST = route(async ({ req, userId }) => {
  const b = await body(req, storySchema);
  return prisma.story.create({
    data: {
      userId, mediaUrl: b.mediaUrl ?? null, text: b.text, textColor: b.textColor, bgColor: b.bgColor, filter: b.filter,
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    },
  });
});
