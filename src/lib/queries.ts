import "server-only";
import { prisma } from "./prisma";
import { canSee, type Viewer } from "./privacy";

/** Public user fields (never select password_hash / google_id / token_version into responses). */
export const userSelect = { id: true, name: true, firstName: true, lastName: true, avatarUrl: true, lastActiveAt: true } as const;

/** What every chat message carries: its sender and, for call log entries, the call. */
export const messageInclude = {
  sender: { select: userSelect },
  call: { select: { id: true, video: true, status: true, callerId: true, answeredAt: true, endedAt: true } },
} as const;

const basePostInclude = {
  author: { select: userSelect },
  group: { select: { id: true, name: true, privacy: true } },
  page: { select: { id: true, name: true, avatarUrl: true } },
  tags: { select: { user: { select: { id: true, name: true } } } },
  likes: { take: 3, orderBy: { createdAt: "desc" }, select: { user: { select: { firstName: true, lastName: true } } } },
  _count: { select: { shares: true } },
} as const;

export function postInclude(uid: string) {
  return {
    ...basePostInclude,
    saved: { where: { userId: uid }, select: { userId: true } },
    sharedPost: { include: basePostInclude },
  } as const;
}

// Types come from the *extended* client so the computed `name` field is included.
const _loadRaw = (uid: string) => prisma.post.findFirstOrThrow({ include: postInclude(uid) });
const _loadBase = () => prisma.post.findFirstOrThrow({ include: basePostInclude });
type RawPost = Awaited<ReturnType<typeof _loadRaw>>;
type BasePost = Awaited<ReturnType<typeof _loadBase>>;

type Agg = { counts: Map<string, Record<string, number>>; mine: Map<string, string> };

async function aggregate(uid: string, ids: string[]): Promise<Agg> {
  const [groups, mine] = await Promise.all([
    prisma.like.groupBy({ by: ["postId", "reactionType"], where: { postId: { in: ids } }, _count: { _all: true } }),
    prisma.like.findMany({ where: { userId: uid, postId: { in: ids } }, select: { postId: true, reactionType: true } }),
  ]);
  const counts = new Map<string, Record<string, number>>();
  for (const g of groups) {
    const rec = counts.get(g.postId!) ?? {};
    rec[g.reactionType] = g._count._all;
    counts.set(g.postId!, rec);
  }
  return { counts, mine: new Map(mine.map((m) => [m.postId!, m.reactionType])) };
}

function shapeBase(p: BasePost, agg: Agg) {
  const { likes, _count, ...rest } = p;
  const video = p.mediaType === "video" ? p.mediaUrls[0] ?? null : null;
  return {
    ...rest,
        // convenience fields for the UI, derived from media_urls/media_type
    images: p.mediaType === "video" ? [] : p.mediaUrls,
    video,
    reactionCounts: agg.counts.get(p.id) ?? {},
    reactionTotal: p.likesCount,
    reactorNames: likes.map((l) => `${l.user.firstName} ${l.user.lastName}`.trim()),
    myReaction: agg.mine.get(p.id) ?? null,
    commentCount: p.commentsCount,
    shareCount: _count.shares,
  };
}

/** Shapes posts for the API with batched reaction aggregates. Hides shared posts the viewer can't see. */
export async function shapePosts(posts: RawPost[], v: Viewer) {
  const ids = posts.flatMap((p) => [p.id, ...(p.sharedPost ? [p.sharedPost.id] : [])]);
  const agg = await aggregate(v.uid, ids);
  return posts.map((p) => {
    const { saved, sharedPost, ...rest } = p;
    return {
      ...shapeBase(rest as BasePost, agg),
      saved: saved.length > 0,
      sharedPost: sharedPost && canSee(v, sharedPost) ? shapeBase(sharedPost, agg) : null,
    };
  });
}
export type PostDTO = Awaited<ReturnType<typeof shapePosts>>[number];
