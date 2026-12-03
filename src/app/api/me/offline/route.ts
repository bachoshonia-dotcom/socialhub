import { route } from "@/lib/api";
import { goOffline } from "@/lib/live";

/** navigator.sendBeacon target when the tab closes: friends see the green dot disappear immediately. */
export const POST = route(async ({ userId }) => {
  await goOffline(userId);
  return { ok: true };
});
