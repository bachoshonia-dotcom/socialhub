import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { SESSION_COOKIE, SESSION_MAX_AGE, bearerToken, signSession, verifySession } from "./jwt";

const BCRYPT_ROUNDS = 12;

export const hashPassword = (pw: string) => bcrypt.hash(pw, BCRYPT_ROUNDS);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

/** True when the request comes from the SocialHub mobile app (it asks for a bearer token instead of a cookie). */
export const isMobileClient = (req: Request) => req.headers.get("x-client") === "mobile";

/**
 * Issues a fresh JWT. Browsers get it in an HttpOnly cookie (never readable by JS);
 * the mobile app (`X-Client: mobile`) gets it in the response body and keeps it in SecureStore.
 */
export async function startSession(user: { id: string; tokenVersion: number; onboarded: boolean }, opts: { mobile?: boolean } = {}) {
  const token = await signSession({ sub: user.id, ver: user.tokenVersion, onb: user.onboarded });
  if (opts.mobile) return token;
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return undefined;
}

export function endSession() {
  cookies().set(SESSION_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}

/**
 * Returns the signed-in user's id, or null. Verifies the JWT signature and expiry and that the
 * token version still matches the database (password reset / logout-everywhere revoke tokens).
 * Cached for the duration of a single request.
 */
export const getUserId = cache(async (): Promise<string | null> => {
  const claims = await verifySession(cookies().get(SESSION_COOKIE)?.value ?? bearerToken(headers().get("authorization")));
  if (!claims) return null;
  const user = await prisma.user.findUnique({ where: { id: claims.sub }, select: { tokenVersion: true, bannedAt: true } });
  if (!user || user.tokenVersion !== claims.ver || user.bannedAt) return null;
  return claims.sub;
});

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const appUrl = () => (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");
