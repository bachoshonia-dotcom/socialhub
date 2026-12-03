import { route, body } from "@/lib/api";
import { userIdBody } from "@/lib/validation";
import { acceptRequest } from "@/lib/friends";

/** Accept a pending friend request. Body: { userId } */
export const POST = route(async ({ req, userId }) => acceptRequest(userId, (await body(req, userIdBody)).userId));
