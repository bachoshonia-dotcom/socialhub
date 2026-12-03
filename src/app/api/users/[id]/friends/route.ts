import { prisma } from "@/lib/prisma";
import { route, uuidParam } from "@/lib/api";
import { friendIds, viewer } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";

export const GET = route<{ id: string }>(async ({ params, userId: uid }) => {
  const id = uuidParam(params.id);
  const v = await viewer(uid);
  if (v.blocked.includes(id)) return [];
  const ids = (await friendIds(id)).filter((i) => !v.blocked.includes(i));
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { ...userSelect, city: true, job: true } });
  return Promise.all(
    users.map(async (u) => ({
      ...u,
      mutualCount: (await friendIds(u.id)).filter((f) => v.friends.includes(f)).length,
      isFriend: v.friends.includes(u.id),
    })),
  );
});
