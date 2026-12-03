import { route, uuidParam } from "@/lib/api";
import { finishCall, getCallFor } from "@/lib/calls";

/**
 * POST /api/calls/:id/end — hang up. Cancelling before anyone answered (or the ring timing out)
 * logs a missed call; hanging up an answered call ends it for everyone.
 */
export const POST = route<{ id: string }>(async ({ params, userId }) => {
  const id = uuidParam(params.id);
  const call = await getCallFor(id, userId);
  if (call.status === "ringing") await finishCall(id, call.callerId === userId ? "missed" : "declined");
  else if (call.status === "active") await finishCall(id, "ended");
  return { ok: true };
});
