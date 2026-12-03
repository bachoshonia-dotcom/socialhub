import { route, forbidden, badRequest, ApiError } from "@/lib/api";
import { authorizePusher, canSubscribe } from "@/lib/realtime";

/** Authorizes private Pusher channels: only your own user channel and conversations you're part of. */
export const POST = route(async ({ req, userId }) => {
  const form = new URLSearchParams(await req.text());
  const socketId = form.get("socket_id");
  const channel = form.get("channel_name");
  if (!socketId || !channel || !/^\d+\.\d+$/.test(socketId)) throw badRequest();
  if (!(await canSubscribe(userId, channel))) throw forbidden();
  const auth = authorizePusher(socketId, channel);
  if (!auth) throw new ApiError(503, "Pusher is not configured");
  return auth;
});
