import { route, body } from "@/lib/api";
import { userIdBody } from "@/lib/validation";
import { unfriend } from "@/lib/friends";

/** Unfriend. Body: { userId } */
export const POST = route(async ({ req, userId }) => unfriend(userId, (await body(req, userIdBody)).userId));
