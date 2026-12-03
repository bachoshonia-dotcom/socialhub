import { route, uuidParam } from "@/lib/api";
import { assertParticipant, markRead } from "@/lib/chat";

export const POST = route<{ id: string }>(async ({ params, userId }) => {
  const id = uuidParam(params.id);
  await assertParticipant(id, userId);
  await markRead(id, userId);
  return { ok: true };
});
