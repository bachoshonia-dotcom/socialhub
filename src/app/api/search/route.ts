import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { route, query } from "@/lib/api";
import { viewer, visiblePostsWhere } from "@/lib/privacy";
import { postInclude, shapePosts, userSelect } from "@/lib/queries";

const schema = z.object({
  q: z.string().trim().max(100).default(""),
  type: z.enum(["all", "people", "posts", "groups", "pages"]).default("all"),
  city: z.string().trim().max(100).default(""),
});

/** GET ?q=&type=all|people|posts|groups|pages&city= */
export const GET = route(async ({ req, userId: uid }) => {
  const { q, type, city } = query(req, schema);
  if (!q) return { people: [], posts: [], groups: [], pages: [] };
  const limit = type === "all" ? 5 : 30;
  const contains = (s: string) => ({ contains: s, mode: "insensitive" as const });
  const v = await viewer(uid);
  const want = (t: string) => type === "all" || type === t;
  // every word must match first name, last name, city or job ("Nino Beridze" matches first + last)
  const words = q.split(/\s+/).slice(0, 4);
  const personWhere: Prisma.UserWhereInput = {
    id: { notIn: v.blocked },
    onboarded: true,
    AND: words.map((w) => ({ OR: [{ firstName: contains(w) }, { lastName: contains(w) }, { city: contains(w) }, { job: contains(w) }] })),
    ...(city ? { city: contains(city) } : {}),
  };

  const [people, posts, groups, pages] = await Promise.all([
    want("people") ? prisma.user.findMany({ where: personWhere, select: { ...userSelect, city: true, job: true }, take: limit }) : [],
    want("posts")
      ? prisma.post.findMany({
          where: { AND: [{ content: contains(q) }, visiblePostsWhere(v)] },
          include: postInclude(uid),
          orderBy: { createdAt: "desc" },
          take: limit,
        })
      : [],
    want("groups")
      ? prisma.group.findMany({
          where: { OR: [{ name: contains(q) }, { description: contains(q) }] },
          include: { _count: { select: { members: { where: { status: "active" } } } }, members: { where: { userId: uid }, select: { status: true, role: true } } },
          take: limit,
        })
      : [],
    want("pages")
      ? prisma.page.findMany({
          where: { OR: [{ name: contains(q) }, { category: contains(q) }, { description: contains(q) }] },
          include: { _count: { select: { follows: true } }, follows: { where: { userId: uid } } },
          take: limit,
        })
      : [],
  ]);
  return {
    people: people.map((p) => ({ ...p, isFriend: v.friends.includes(p.id), isMe: p.id === uid })),
    posts: await shapePosts(posts, v),
    groups: groups.map(({ _count, members, ...g }) => ({ ...g, memberCount: _count.members, membership: members[0] ?? null })),
    pages: pages.map(({ _count, follows, ...p }) => ({ ...p, followerCount: _count.follows, following: follows[0]?.following ?? false })),
  };
});
