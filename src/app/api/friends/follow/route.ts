import { route, body } from "@/lib/api";
import { userIdBody } from "@/lib/validation";
import { followUser, unfollowUser } from "@/lib/friends";

/** POST = follow, DELETE = unfollow. Body: { userId } */
export const POST = route(async ({ req, userId }) => followUser(userId, (await body(req, userIdBody)).userId));
export const DELETE = route(async ({ req, userId }) => unfollowUser(userId, (await body(req, userIdBody)).userId));
