import { prisma } from "@/lib/prisma";
import { route, badRequest } from "@/lib/api";
import { markNotificationsSchema } from "@/lib/validation";
import { userSelect } from "@/lib/queries";
import { publish, userChannel } from "@/lib/realtime";

/** GET ?filter=unread — latest 50 notifications. */
export const GET = route(async ({ req, userId }) => {
  const unreadOnly = new URL(req.url).searchParams.get("filter") === "unread";
  return prisma.notification.findMany({
    where: { userId, ...(unreadOnly ? { isRead: false } : {}) },
    include: { actor: { select: userSelect } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
});

/** PATCH { ids? } — mark the given notifications (or all) as read. */
export const PATCH = route(async ({ req, userId }) => {
  // body is optional: no body = mark everything as read
  const raw = (await req.text()).trim();
  let json: unknown = {};
  try {
    if (raw) json = JSON.parse(raw);
  } catch {
    throw badRequest("Request body must be valid JSON");
  }
  const { ids } = markNotificationsSchema.parse(json);
  const r = await prisma.notification.updateMany({
    where: { userId, isRead: false, ...(ids ? { id: { in: ids } } : {}) },
    data: { isRead: true },
  });
  await publish(userChannel(userId), "notifications:read", { ids: ids ?? null }); // other tabs
  return { updated: r.count };
});
