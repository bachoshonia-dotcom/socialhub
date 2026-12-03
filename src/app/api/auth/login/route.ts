import { prisma } from "@/lib/prisma";
import { publicRoute, body, unauthorized, ApiError } from "@/lib/api";
import { hashPassword, isMobileClient, startSession, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { rateLimit, clientIp } from "@/lib/rate-limit";

// Dummy hash so a missing user takes as long as a wrong password (no user enumeration by timing).
let dummyHash: Promise<string> | null = null;

export const POST = publicRoute(async ({ req }) => {
  const ip = clientIp(req);
  const { email, password } = await body(req, loginSchema);
  rateLimit(`login:${ip}`, 20, 15 * 60_000);
  rateLimit(`login:${email}`, 8, 15 * 60_000);
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, tokenVersion: true, onboarded: true, bannedAt: true },
  });
  const ok = await verifyPassword(password, user?.passwordHash ?? (await (dummyHash ??= hashPassword("not-a-real-password"))));
  if (!user || !user.passwordHash || !ok) throw unauthorized("Incorrect email or password");
  if (user.bannedAt) throw new ApiError(403, "Your account has been suspended");
  const token = await startSession(user, { mobile: isMobileClient(req) });
  return { id: user.id, onboarded: user.onboarded, ...(token && { token }) };
});
