import { route } from "@/lib/api";
import { adminStats, requireAdmin } from "@/lib/admin";

/** GET — KPI totals + 30-day daily series (new users, new posts, comments). */
export const GET = route(async ({ userId }) => {
  await requireAdmin(userId);
  return adminStats(30);
});
