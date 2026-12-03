import { v2 as cloudinary } from "cloudinary";
import { route } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";

const configured = Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

/** Cap stored originals at 2560px (delivery sizes come from f_auto/q_auto/w_ in src/lib/image.ts). */
const IMAGE_TRANSFORMATION = "c_limit,h_2560,w_2560";

/**
 * Signed *direct* upload: the browser / mobile app sends the file straight to Cloudinary with these
 * short-lived parameters, so large photos and videos never pass through our server
 * (Vercel functions reject request bodies over ~4.5 MB). The signature pins the folder to the user,
 * so a client can't write anywhere else. Returns { direct: false } when Cloudinary isn't configured —
 * clients then fall back to POST /api/upload (local disk in development).
 */
export const POST = route(async ({ req, userId }) => {
  if (!configured) return { direct: false };
  const { kind } = (await req.json().catch(() => ({}))) as { kind?: string };
  // Cloudinary keeps audio (voice messages) under the "video" resource type
  const resourceType = kind === "video" || kind === "audio" ? "video" : "image";
  rateLimit(`upload:${userId}`, 60, 60 * 60_000);

  const params: Record<string, string | number> = { folder: `socialhub/${userId}`, timestamp: Math.round(Date.now() / 1000) };
  if (resourceType === "image") params.transformation = IMAGE_TRANSFORMATION;
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!);

  return {
    direct: true,
    url: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
    fields: { ...params, api_key: process.env.CLOUDINARY_API_KEY!, signature },
  };
});
