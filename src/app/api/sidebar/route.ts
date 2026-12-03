import { prisma } from "@/lib/prisma";
import { route } from "@/lib/api";
import { viewer } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";

export const GET = route(async ({ userId: uid }) => {
  const v = await viewer(uid);
  const [friends, groupConvos, myGroups, suggestedPages] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: v.friends } }, select: { ...userSelect, birthday: true }, orderBy: { lastActiveAt: "desc" } }),
    prisma.conversation.findMany({
      where: { isGroup: true, participants: { some: { userId: uid } } },
      include: { participants: { include: { user: { select: userSelect } }, take: 3 } },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.group.findMany({ where: { id: { in: v.groups } }, select: { id: true, name: true, coverUrl: true }, take: 6 }),
    // "Sponsored" = real pages the user doesn't follow yet, most followed first
    prisma.page.findMany({
      where: { ownerId: { not: uid }, follows: { none: { userId: uid } } },
      select: { id: true, name: true, category: true, avatarUrl: true, coverUrl: true, _count: { select: { follows: true } } },
      orderBy: { follows: { _count: "desc" } },
      take: 2,
    }),
  ]);
  const today = new Date();
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const birthdays = friends
    .filter((f) => f.birthday)
    .map((f) => {
      const b = new Date(f.birthday!);
      const next = new Date(today.getFullYear(), b.getUTCMonth(), b.getUTCDate());
      if (next < midnight) next.setFullYear(today.getFullYear() + 1);
      return { id: f.id, name: (f as { name: string }).name, avatarUrl: f.avatarUrl, days: Math.round((next.getTime() - midnight.getTime()) / 86400_000) };
    })
    .filter((b) => b.days <= 7)
    .sort((a, b) => a.days - b.days);
  return {
    birthdays,
    contacts: friends.map(({ birthday: _b, ...f }) => f),
    groupConversations: groupConvos.map((c) => ({ id: c.id, name: c.name, imageUrl: c.imageUrl, participants: c.participants.map((p) => p.user) })),
    groups: myGroups,
    sponsored: suggestedPages.map(({ _count, ...p }) => ({ ...p, followerCount: _count.follows })),
  };
});
