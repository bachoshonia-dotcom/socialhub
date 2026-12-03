import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { publicRoute, body } from "@/lib/api";
import { forgotSchema } from "@/lib/validation";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { appUrl } from "@/lib/auth";

export const POST = publicRoute(async ({ req }) => {
  rateLimit(`forgot:${clientIp(req)}`, 5, 15 * 60_000);
  const { email } = await body(req, forgotSchema);
  const user = await prisma.user.findUnique({ where: { email }, select: { email: true } });
  // Always respond OK so we don't leak which emails exist
  if (!user) return { ok: true };
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await prisma.passwordResetToken.deleteMany({ where: { email } });
  await prisma.passwordResetToken.create({ data: { email, tokenHash, expiresAt: new Date(Date.now() + 3600_000) } });
  const url = `${appUrl()}/reset-password?token=${token}`;
  // Hook up an email provider (Resend, SendGrid, Nodemailer…) here. In development the link is logged and returned.
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n🔑 Password reset link for ${email}: ${url}\n`);
    return { ok: true, devLink: url };
  }
  return { ok: true };
});
