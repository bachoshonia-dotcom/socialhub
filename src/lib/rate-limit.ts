import "server-only";
import { ApiError } from "./api";

// Simple fixed-window limiter. In-memory = per server instance; on serverless use Upstash/Redis for a global limit.
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  b.count++;
  if (b.count > limit) throw new ApiError(429, `Too many attempts. Try again in ${Math.ceil((b.reset - now) / 1000)}s`);
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}
