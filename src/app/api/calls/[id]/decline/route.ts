import { route, uuidParam } from "@/lib/api";
import { finishCall, getCallFor } from "@/lib/calls";

/** POST /api/calls/:id/decline — reject a ringing call. */
export const POST = route<{ id: string }>(async ({ params, userId }) => {
  const id = uuidParam(params.id);
  const call = await getCallFor(id, userId);
  if (call.status === "ringing" && call.callerId !== userId) await finishCall(id, "declined");
  return { ok: true };
});
