import { route, body } from "@/lib/api";
import { userIdBody } from "@/lib/validation";
import { declineRequest } from "@/lib/friends";

/** Decline a pending friend request. Body: { userId } */
export const POST = route(async ({ req, userId }) => declineRequest(userId, (await body(req, userIdBody)).userId));
