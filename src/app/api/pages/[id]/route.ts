import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, notFound, forbidden } from "@/lib/api";
import { pageSchema } from "@/lib/validation";
import { userSelect } from "@/lib/queries";
import { notify } from "@/lib/notify";

type P = { id: string };
const actionSchema = z.object({ action: z.enum(["follow", "like"]) });

async function load(id: string) {
  const page = await prisma.page.findUnique({ where: { id: uuidParam(id) } });
  if (!page) throw notFound("Page not found");
  return page;
}

export const GET = route<P>(async ({ params, userId: uid }) => {
  const p = await prisma.page.findUnique({
    where: { id: uuidParam(params.id) },
    include: { owner: { select: userSelect }, follows: { where: { userId: uid } } },
  });
  if (!p) throw notFound("Page not found");
  const [followerCount, likeCount] = await Promise.all([
    prisma.pageFollow.count({ where: { pageId: p.id, following: true } }),
    prisma.pageFollow.count({ where: { pageId: p.id, liked: true } }),
  ]);
  const { follows, ...rest } = p;
  return { ...rest, followerCount, likeCount, following: follows[0]?.following ?? false, liked: follows[0]?.liked ?? false, isOwner: p.ownerId === uid };
});

/** POST { action: follow | like } — toggles */
export const POST = route<P>(async ({ req, params, userId: uid }) => {
  const page = await load(params.id);
  const { action } = await body(req, actionSchema);
  const key = { pageId_userId: { pageId: page.id, userId: uid } };
  const existing = await prisma.pageFollow.findUnique({ where: key });
  const following = action === "follow" ? !existing?.following : existing?.following ?? true;
  const liked = action === "like" ? !existing?.liked : existing?.liked ?? false;
  await prisma.pageFollow.upsert({ where: key, create: { pageId: page.id, userId: uid, following, liked }, update: { following, liked } });
  if ((action === "like" && liked) || (action === "follow" && following))
    await notify({ userId: page.ownerId, actorId: uid, type: "page", link: `/pages/${page.id}`, text: `${action === "like" ? "liked" : "followed"} your page ${page.name}` });
  return { following, liked };
});

export const PATCH = route<P>(async ({ req, params, userId }) => {
  const page = await load(params.id);
  if (page.ownerId !== userId) throw forbidden();
  return prisma.page.update({ where: { id: page.id }, data: await body(req, pageSchema.partial()) });
});

export const DELETE = route<P>(async ({ params, userId }) => {
  const page = await load(params.id);
  if (page.ownerId !== userId) throw forbidden();
  await prisma.page.delete({ where: { id: page.id } });
  return { ok: true };
});
