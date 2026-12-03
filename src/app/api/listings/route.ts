import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, query } from "@/lib/api";
import { listingSchema } from "@/lib/validation";
import { viewer } from "@/lib/privacy";
import { userSelect } from "@/lib/queries";

const listQuery = z.object({
  category: z.string().max(50).optional(),
  q: z.string().trim().max(100).optional(),
  min: z.coerce.number().min(0).optional(),
  max: z.coerce.number().min(0).optional(),
  mine: z.string().optional(),
});

/** GET ?category=&q=&min=&max=&mine=1 */
export const GET = route(async ({ req, userId: uid }) => {
  const q = query(req, listQuery);
  const v = await viewer(uid);
  const listings = await prisma.listing.findMany({
    where: {
      sellerId: q.mine ? uid : { notIn: v.blocked },
      ...(q.mine ? {} : { sold: false }),
      ...(q.category ? { category: q.category } : {}),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: "insensitive" } }, { description: { contains: q.q, mode: "insensitive" } }] } : {}),
      ...(q.min || q.max ? { price: { ...(q.min ? { gte: q.min } : {}), ...(q.max ? { lte: q.max } : {}) } } : {}),
    },
    include: { seller: { select: userSelect } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return listings.map((l) => ({ ...l, price: Number(l.price) }));
});

export const POST = route(async ({ req, userId }) => {
  const b = await body(req, listingSchema);
  const l = await prisma.listing.create({ data: { ...b, sellerId: userId } });
  return { ...l, price: Number(l.price) };
});
