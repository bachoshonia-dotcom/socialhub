import { route, body } from "@/lib/api";
import { userIdBody } from "@/lib/validation";
import { sendRequest, cancelRequest } from "@/lib/friends";

/** POST = send a friend request, DELETE = cancel it. Body: { userId } */
export const POST = route(async ({ req, userId }) => sendRequest(userId, (await body(req, userIdBody)).userId));
export const DELETE = route(async ({ req, userId }) => cancelRequest(userId, (await body(req, userIdBody)).userId));
