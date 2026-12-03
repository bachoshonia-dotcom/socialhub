import { z } from "zod";
import { route, body, forbidden, notFound } from "@/lib/api";
import { bus, canSubscribe } from "@/lib/realtime";

const schema = z.object({
  connectionId: z.string().uuid(),
  channel: z.string().max(100),
  action: z.enum(["subscribe", "unsubscribe"]).default("subscribe"),
});

/** Adds / removes a channel on one of *my* SSE connections, after checking I may listen to it. */
export const POST = route(async ({ req, userId }) => {
  const { connectionId, channel, action } = await body(req, schema);
  const conn = bus.connections.get(connectionId);
  if (!conn || conn.uid !== userId) throw notFound("Connection not found");
  if (action === "unsubscribe") {
    conn.channels.delete(channel);
    return { ok: true };
  }
  if (!(await canSubscribe(userId, channel))) throw forbidden();
  conn.channels.add(channel);
  return { ok: true };
});
