import { NextResponse } from "next/server";
import { pusherWebhookEvents } from "@/lib/realtime";
import { goOffline } from "@/lib/live";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/**
 * Pusher "channel existence" webhook (Pusher dashboard → Webhooks → https://<app>/api/pusher/webhook).
 * When the last browser tab of a user disconnects, Pusher reports `channel_vacated` for
 * private-user-{id}, so friends see the user go offline even if the tab crashed without a beacon.
 * Public route: authenticity comes from Pusher's HMAC signature (X-Pusher-Signature) instead of a cookie.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const headers = Object.fromEntries(req.headers.entries());
  const events = pusherWebhookEvents(headers, rawBody);
  if (!events) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  for (const e of events) {
    const m = e.name === "channel_vacated" && e.channel.match(/^private-user-([0-9a-f-]{36})$/);
    if (!m) continue;
    const user = await prisma.user.findUnique({ where: { id: m[1] }, select: { id: true } });
    if (user) await goOffline(user.id);
  }
  return NextResponse.json({ ok: true });
}
