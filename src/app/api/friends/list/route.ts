import { prisma } from "@/lib/prisma";
import { route, query } from "@/lib/api";
import { friendsListQuery } from "@/lib/validation";
import { friendIds, viewer } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";

const select = { ...userSelect, city: true, job: true } as const;

/** GET /api/friends/list?tab=all | received | sent | suggestions | blocked */
export const GET = route(async ({ req, userId: uid }) => {
  const { tab } = query(req, friendsListQuery);
  const v = await viewer(uid);
  const mine = new Set(v.friends);
  const mutual = async (id: string) => (await friendIds(id)).filter((f) => mine.has(f)).length;

  if (tab === "received" || tab === "sent") {
    const rows = await prisma.friendship.findMany({
      where: tab === "received" ? { receiverId: uid, status: "pending" } : { requesterId: uid, status: "pending" },
      include: { requester: { select }, receiver: { select } },
      orderBy: { createdAt: "desc" },
    });
    return Promise.all(rows.map(async (r) => {
      const u = tab === "received" ? r.requester : r.receiver;
      return { ...u, mutualCount: await mutual(u.id), requestedAt: r.createdAt };
    }));
  }

  if (tab === "blocked") {
    const rows = await prisma.friendship.findMany({ where: { requesterId: uid, status: "blocked" }, include: { receiver: { select } } });
    return rows.map((r) => ({ ...r.receiver, mutualCount: 0 }));
  }

  if (tab === "suggestions") {
    const pending = await prisma.friendship.findMany({
      where: { OR: [{ requesterId: uid }, { receiverId: uid }] },
      select: { requesterId: true, receiverId: true },
    });
    const exclude = new Set([uid, ...pending.flatMap((p) => [p.requesterId, p.receiverId])]);
    const candidates = await prisma.user.findMany({ where: { id: { notIn: [...exclude] }, onboarded: true }, select, take: 50 });
    const scored = await Promise.all(candidates.map(async (c) => ({ ...c, mutualCount: await mutual(c.id) })));
    return scored.sort((a, b) => b.mutualCount - a.mutualCount).slice(0, 20);
  }

  const users = await prisma.user.findMany({
    where: { id: { in: v.friends } },
    select: { ...select, birthday: true },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });
  return Promise.all(users.map(async (u) => ({ ...u, mutualCount: await mutual(u.id) })));
});
