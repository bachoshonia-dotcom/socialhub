import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { route, body, ApiError } from "@/lib/api";
import { endSession, isMobileClient, startSession, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { profileSchema } from "@/lib/validation";

const deleteAccountSchema = z.object({ password: z.string().max(200).optional(), confirm: z.string().max(20).optional() });

const meSelect = {
  id: true, email: true, name: true, firstName: true, lastName: true, avatarUrl: true, coverUrl: true, bio: true,
  city: true, hometown: true, job: true, education: true, relationship: true, birthday: true, onboarded: true,
  createdAt: true, passwordHash: true, isAdmin: true,
} as const;

export const GET = route(async ({ userId }) => {
  const { passwordHash, ...me } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: meSelect });
  return { ...me, hasPassword: Boolean(passwordHash) };
});

export const PATCH = route(async ({ req, userId }) => {
  const { birthday, ...data } = await body(req, profileSchema);
  const user = await prisma.user.update({
    where: { id: userId },
    data: { ...data, ...(birthday !== undefined ? { birthday: birthday ? new Date(birthday) : null } : {}) },
    select: { id: true, tokenVersion: true, onboarded: true },
  });
  // the JWT carries the onboarded flag for the middleware — re-issue it when it changes
  const token = data.onboarded ? await startSession(user, { mobile: isMobileClient(req) }) : undefined;
  return { id: user.id, ...(token && { token }) };
});

/**
 * Permanently delete the signed-in account (App Store 5.1.1(v) / Google Play account-deletion policy).
 * Password accounts must confirm with their password; Google-only accounts type DELETE.
 * Everything the user created cascades in the database; their uploaded media is removed from Cloudinary.
 */
export const DELETE = route(async ({ req, userId }) => {
  const { password, confirm } = await body(req, deleteAccountSchema);
  rateLimit(`delete-account:${userId}`, 5, 15 * 60_000);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user) throw new ApiError(404, "Account not found");
  if (user.passwordHash) {
    if (!password || !(await verifyPassword(password, user.passwordHash))) throw new ApiError(403, "Incorrect password");
  } else if (confirm !== "DELETE") {
    throw new ApiError(400, 'Type "DELETE" to confirm');
  }

  await prisma.user.delete({ where: { id: userId } });
  await deleteUserMedia(userId);
  endSession();
  return { ok: true };
});

async function deleteUserMedia(userId: string) {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env;
  if (!cloud_name || !api_key || !api_secret) return;
  const { v2: cloudinary } = await import("cloudinary");
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  const prefix = `socialhub/${userId}/`;
  // best effort: the account is already gone; a leftover file must not turn this into an error
  await Promise.allSettled([
    cloudinary.api.delete_resources_by_prefix(prefix, { resource_type: "image" }),
    cloudinary.api.delete_resources_by_prefix(prefix, { resource_type: "video" }),
  ]);
}
