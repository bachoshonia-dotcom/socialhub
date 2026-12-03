import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, notFound, forbidden } from "@/lib/api";
import { listingSchema } from "@/lib/validation";
import { viewer } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";

type P = { id: string };
const updateSchema = listingSchema.partial().extend({ sold: z.boolean().optional() });

async function own(id: string, uid: string) {
  const l = await prisma.listing.findUnique({ where: { id: uuidParam(id) } });
  if (!l) throw notFound();
  if (l.sellerId !== uid) throw forbidden();
  return l;
}

export const GET = route<P>(async ({ params, userId }) => {
  const l = await prisma.listing.findUnique({
    where: { id: uuidParam(params.id) },
    include: { seller: { select: { ...userSelect, city: true, createdAt: true } } },
  });
  if (!l || (await viewer(userId)).blocked.includes(l.sellerId)) throw notFound("Listing not found");
  return { ...l, price: Number(l.price) };
});

export const PATCH = route<P>(async ({ req, params, userId }) => {
  const l = await own(params.id, userId);
  const updated = await prisma.listing.update({ where: { id: l.id }, data: await body(req, updateSchema) });
  return { ...updated, price: Number(updated.price) };
});

export const DELETE = route<P>(async ({ params, userId }) => {
  const l = await own(params.id, userId);
  await prisma.listing.delete({ where: { id: l.id } });
  return { ok: true };
});
