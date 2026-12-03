import { route, uuidParam } from "@/lib/api";
import { callPayload, getCallFor } from "@/lib/calls";

/** GET /api/calls/:id — call state (e.g. the app was opened from an "incoming call" push). */
export const GET = route<{ id: string }>(async ({ params, userId }) => {
  const call = await getCallFor(uuidParam(params.id), userId);
  return callPayload(call, userId);
});
