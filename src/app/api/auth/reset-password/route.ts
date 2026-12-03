import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { publicRoute, body, badRequest } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { resetSchema } from "@/lib/validation";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const POST = publicRoute(async ({ req }) => {
  rateLimit(`reset:${clientIp(req)}`, 10, 15 * 60_000);
  const { token, password } = await body(req, resetSchema);
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!record || record.expiresAt < new Date()) throw badRequest("This reset link is invalid or has expired");
  await prisma.$transaction([
    // bumping token_version signs out every existing session
    prisma.user.update({
      where: { email: record.email },
      data: { passwordHash: await hashPassword(password), tokenVersion: { increment: 1 } },
    }),
    prisma.passwordResetToken.deleteMany({ where: { email: record.email } }),
  ]);
  return { ok: true };
});
