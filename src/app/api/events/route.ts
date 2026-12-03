import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, query } from "@/lib/api";
import { eventSchema } from "@/lib/validation";
import { userSelect } from "@/lib/queries";

const listQuery = z.object({ tab: z.enum(["upcoming", "going", "hosting", "past"]).default("upcoming") });

/** GET ?tab=upcoming|going|hosting|past */
export const GET = route(async ({ req, userId: uid }) => {
  const { tab } = query(req, listQuery);
  const now = new Date();
  const where =
    tab === "going" ? { responses: { some: { userId: uid } }, startsAt: { gte: now } }
    : tab === "hosting" ? { hostId: uid }
    : tab === "past" ? { startsAt: { lt: now } }
    : { startsAt: { gte: now } };
  const events = await prisma.event.findMany({
    where,
    include: { host: { select: userSelect }, responses: { select: { userId: true, status: true } } },
    orderBy: { startsAt: tab === "past" ? "desc" : "asc" },
    take: 100,
  });
  return events.map(({ responses, ...e }) => ({
    ...e,
    goingCount: responses.filter((r) => r.status === "going").length,
    interestedCount: responses.filter((r) => r.status === "interested").length,
    myStatus: responses.find((r) => r.userId === uid)?.status ?? null,
  }));
});

export const POST = route(async ({ req, userId }) => {
  const b = await body(req, eventSchema);
  return prisma.event.create({
    data: { ...b, coverUrl: b.coverUrl ?? null, startsAt: new Date(b.startsAt), hostId: userId, responses: { create: { userId, status: "going" } } },
  });
});
