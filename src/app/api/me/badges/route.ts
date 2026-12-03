import { route } from "@/lib/api";
import { badges } from "@/lib/live";

/** Unread notifications / conversations and pending friend requests for the navbar. */
export const GET = route(async ({ userId }) => badges(userId));
