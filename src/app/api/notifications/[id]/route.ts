import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { route, uuidParam } from "@/lib/api";

type P = { id: string };
const schema = z.object({ isRead: z.boolean().default(true) });

export const PATCH = route<P>(async ({ req, params, userId }) => {
  const { isRead } = schema.parse(await req.json().catch(() => ({})));
  await prisma.notification.updateMany({ where: { id: uuidParam(params.id), userId }, data: { isRead } });
  return { ok: true };
});

export const DELETE = route<P>(async ({ params, userId }) => {
  await prisma.notification.deleteMany({ where: { id: uuidParam(params.id), userId } });
  return { ok: true };
});
