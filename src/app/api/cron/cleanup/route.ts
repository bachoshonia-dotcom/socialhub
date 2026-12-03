import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sweepStaleCalls } from "@/lib/calls";

/**
 * Deletes stories older than 24h and expired password-reset tokens, and closes abandoned calls.
 * Called by Vercel Cron (vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 * On Supabase, pg_cron does the same every 10 minutes (see the supabase_security migration).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const now = new Date();
  const [stories, tokens] = await Promise.all([
    prisma.story.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  const closedCalls = await sweepStaleCalls();
  return NextResponse.json({ deletedStories: stories.count, deletedTokens: tokens.count, closedCalls });
}
