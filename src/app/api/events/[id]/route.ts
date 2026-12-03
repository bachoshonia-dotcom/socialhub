import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, notFound, forbidden } from "@/lib/api";
import { userSelect } from "@/lib/queries";
import { notify } from "@/lib/notify";

type P = { id: string };
const rsvpSchema = z.object({ status: z.enum(["going", "interested"]).nullable() });

async function load(id: string) {
  const e = await prisma.event.findUnique({ where: { id: uuidParam(id) } });
  if (!e) throw notFound("Event not found");
  return e;
}

export const GET = route<P>(async ({ params, userId: uid }) => {
  const e = await prisma.event.findUnique({
    where: { id: uuidParam(params.id) },
    include: { host: { select: userSelect }, responses: { include: { user: { select: userSelect } } } },
  });
  if (!e) throw notFound("Event not found");
  const { responses, ...rest } = e;
  return {
    ...rest,
    going: responses.filter((r) => r.status === "going").map((r) => r.user),
    interested: responses.filter((r) => r.status === "interested").map((r) => r.user),
    myStatus: responses.find((r) => r.userId === uid)?.status ?? null,
    isHost: e.hostId === uid,
  };
});

/** POST { status: going | interested | null } */
export const POST = route<P>(async ({ req, params, userId: uid }) => {
  const e = await load(params.id);
  const { status } = await body(req, rsvpSchema);
  if (!status) {
    await prisma.eventResponse.deleteMany({ where: { eventId: e.id, userId: uid } });
    return { status: null };
  }
  const key = { eventId_userId: { eventId: e.id, userId: uid } };
  await prisma.eventResponse.upsert({ where: key, create: { eventId: e.id, userId: uid, status }, update: { status } });
  await notify({ userId: e.hostId, actorId: uid, type: "event", link: `/events/${e.id}`, text: `is ${status === "going" ? "going to" : "interested in"} ${e.title}` });
  return { status };
});

export const DELETE = route<P>(async ({ params, userId }) => {
  const e = await load(params.id);
  if (e.hostId !== userId) throw forbidden();
  await prisma.event.delete({ where: { id: e.id } });
  return { ok: true };
});
