import { route } from "@/lib/api";
import { heartbeat } from "@/lib/live";

/** Called every 25s by the client: marks me online (and tells my friends if I just came online). */
export const POST = route(async ({ userId }) => heartbeat(userId));
