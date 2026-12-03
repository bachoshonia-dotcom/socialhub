import { route, body } from "@/lib/api";
import { userIdBody } from "@/lib/validation";
import { block, unblock } from "@/lib/friends";

/** POST = block, DELETE = unblock. Body: { userId } */
export const POST = route(async ({ req, userId }) => block(userId, (await body(req, userIdBody)).userId));
export const DELETE = route(async ({ req, userId }) => unblock(userId, (await body(req, userIdBody)).userId));
