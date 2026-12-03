// Edge-safe JWT helpers (used by middleware and route handlers).
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "sh_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type SessionClaims = { sub: string; ver: number; onb: boolean };

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set and at least 32 characters long");
  return new TextEncoder().encode(s);
}

/**
 * Claims follow Supabase conventions (sub = user uuid, role/aud = "authenticated"), so if JWT_SECRET
 * is set to your Supabase project's JWT secret the same token also satisfies auth.uid() in RLS policies.
 */
export async function signSession(c: SessionClaims) {
  return new SignJWT({ ver: c.ver, onb: c.onb, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(c.sub)
    .setAudience("authenticated")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

/**
 * The mobile app can't use cookies the same way a browser does: it sends the same JWT as
 * `Authorization: Bearer <token>` (kept in the device's secure storage).
 */
export function bearerToken(authorization: string | null | undefined) {
  const m = authorization?.match(/^Bearer\s+([A-Za-z0-9._-]+)$/);
  return m ? m[1] : null;
}

export async function verifySession(token: string | undefined | null): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], audience: "authenticated" });
    if (typeof payload.sub !== "string") return null;
    return { sub: payload.sub, ver: Number(payload.ver ?? 0), onb: Boolean(payload.onb) };
  } catch {
    return null;
  }
}
