import { prisma } from "@/lib/prisma";
import { publicRoute, body, conflict } from "@/lib/api";
import { hashPassword, isMobileClient, startSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const POST = publicRoute(async ({ req }) => {
  rateLimit(`register:${clientIp(req)}`, 10, 60 * 60_000);
  const { firstName, lastName, email, password } = await body(req, registerSchema);
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } }))
    throw conflict("An account with this email already exists");
  const user = await prisma.user.create({
    data: { firstName, lastName, email, passwordHash: await hashPassword(password) },
    select: { id: true, tokenVersion: true, onboarded: true },
  });
  const token = await startSession(user, { mobile: isMobileClient(req) });
  return { id: user.id, onboarded: false, ...(token && { token }) };
});
