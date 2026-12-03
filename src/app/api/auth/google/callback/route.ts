import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { appUrl, googleEnabled, startSession } from "@/lib/auth";

const profileSchema = z.object({
  sub: z.string(),
  email: z.string().email(),
  email_verified: z.boolean(),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
  name: z.string().optional(),
  picture: z.string().url().optional(),
});

export async function GET(req: Request) {
  const fail = (code: string) => NextResponse.redirect(`${appUrl()}/login?error=${code}`);
  if (!googleEnabled) return fail("google_disabled");
  const sp = new URL(req.url).searchParams;
  const state = cookies().get("g_state")?.value;
  const verifier = cookies().get("g_verifier")?.value;
  cookies().delete("g_state");
  cookies().delete("g_verifier");
  if (!sp.get("code") || !state || sp.get("state") !== state || !verifier) return fail("oauth_state");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: sp.get("code")!,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${appUrl()}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) return fail("oauth_token");
    const { access_token } = (await tokenRes.json()) as { access_token: string };
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    const info = profileSchema.parse(await infoRes.json());
    if (!info.email_verified) return fail("email_unverified");
    const email = info.email.toLowerCase();
    const [first, ...rest] = (info.name ?? email.split("@")[0]).split(" ");

    const existing = await prisma.user.findFirst({ where: { OR: [{ googleId: info.sub }, { email }] } });
    const select = { id: true, tokenVersion: true, onboarded: true, bannedAt: true } as const;
    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: { googleId: info.sub, avatarUrl: existing.avatarUrl ?? info.picture ?? null },
          select,
        })
      : await prisma.user.create({
          data: {
            email,
            googleId: info.sub,
            firstName: (info.given_name ?? first).slice(0, 50),
            lastName: (info.family_name ?? rest.join(" ")).slice(0, 50),
            avatarUrl: info.picture ?? null,
          },
          select,
        });
    if (user.bannedAt) return fail("suspended");
    await startSession(user);
    return NextResponse.redirect(`${appUrl()}${user.onboarded ? "/" : "/onboarding"}`);
  } catch (e) {
    console.error("Google sign-in failed", e);
    return fail("oauth_failed");
  }
}
