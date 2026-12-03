import { prisma } from "@/lib/prisma";
import { route, body } from "@/lib/api";
import { pushTokenSchema, pushTokenDeleteSchema } from "@/lib/validation";

/** POST { token, platform } — register this device for push notifications (re-assigns a token that changed hands). */
export const POST = route(async ({ req, userId }) => {
  const { token, platform } = await body(req, pushTokenSchema);
  await prisma.pushToken.upsert({
    where: { token },
    create: { token, platform, userId },
    update: { userId, platform, lastUsedAt: new Date() },
  });
  return { ok: true };
});

/** DELETE { token } — on logout, stop pushing to this device. */
export const DELETE = route(async ({ req, userId }) => {
  const { token } = await body(req, pushTokenDeleteSchema);
  await prisma.pushToken.deleteMany({ where: { token, userId } });
  return { ok: true };
});
