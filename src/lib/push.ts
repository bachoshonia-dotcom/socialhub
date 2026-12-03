import "server-only";
import { prisma } from "./prisma";

/**
 * Expo push notifications (mobile app).
 * Uses Expo's push service directly (no SDK needed). If "Enhanced push security" is enabled in the
 * Expo dashboard, set EXPO_ACCESS_TOKEN. Tokens Expo reports as DeviceNotRegistered are deleted.
 * Best-effort: never throws, never delays a request by more than ~3s.
 */
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export type PushMessage = { title: string; body: string; data?: Record<string, unknown>; badge?: number };

type Ticket = { status: "ok" | "error"; id?: string; message?: string; details?: { error?: string } };

export async function sendPush(userIds: string[], msg: PushMessage) {
  if (!userIds.length || process.env.PUSH_DISABLED === "true") return;
  try {
    const tokens = await prisma.pushToken.findMany({ where: { userId: { in: userIds } }, select: { token: true } });
    if (!tokens.length) return;
    const messages = tokens.map((t) => ({
      to: t.token,
      title: msg.title,
      body: msg.body.slice(0, 180),
      data: msg.data ?? {},
      sound: "default",
      priority: "high",
      channelId: "default",
      ...(msg.badge !== undefined && { badge: msg.badge }),
    }));
    const stale: string[] = [];
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      const res = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(process.env.EXPO_ACCESS_TOKEN && { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }),
        },
        body: JSON.stringify(chunk),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) {
        console.error("expo push failed", res.status, await res.text().catch(() => ""));
        continue;
      }
      const { data } = (await res.json()) as { data: Ticket[] };
      data?.forEach((t, j) => { if (t.details?.error === "DeviceNotRegistered") stale.push(chunk[j].to); });
    }
    if (stale.length) await prisma.pushToken.deleteMany({ where: { token: { in: stale } } });
  } catch (e) {
    console.error("expo push error", e);
  }
}
