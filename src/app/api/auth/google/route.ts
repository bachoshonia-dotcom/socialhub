import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appUrl, googleEnabled } from "@/lib/auth";

/** Starts the Google OAuth 2.0 authorization-code flow (with state + PKCE). */
export async function GET() {
  if (!googleEnabled) return NextResponse.redirect(`${appUrl()}/login?error=google_disabled`);
  const state = crypto.randomBytes(16).toString("hex");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  const opts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/api/auth/google", maxAge: 600 };
  cookies().set("g_state", state, opts);
  cookies().set("g_verifier", verifier, opts);
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${appUrl()}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}
