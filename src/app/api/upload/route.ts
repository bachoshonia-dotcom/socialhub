import { v2 as cloudinary } from "cloudinary";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { route, badRequest, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_FILES, checkMediaFile, extensionFor, mediaKind } from "@/lib/media-limits";

const useCloudinary = Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
if (useCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Server-side upload: Cloudinary, or local disk (public/uploads) in development.
 * Clients prefer the signed direct upload (POST /api/upload/sign) and only use this route as a fallback —
 * on Vercel, request bodies over ~4.5 MB never reach a function.
 */
export const POST = route(async ({ req, userId }) => {
  rateLimit(`upload:${userId}`, 60, 60 * 60_000);
  if (!useCloudinary && process.env.NODE_ENV === "production")
    throw new ApiError(503, "Uploads are not configured (set CLOUDINARY_* env vars)");
  const form = await req.formData().catch(() => {
    throw badRequest("Expected multipart/form-data");
  });
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (!files.length) throw badRequest("No files");
  if (files.length > MAX_FILES) throw badRequest(`Up to ${MAX_FILES} files at a time`);
  for (const f of files) {
    const problem = checkMediaFile(f);
    if (problem) throw badRequest(problem);
  }

  const urls: string[] = [];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const kind = mediaKind(file.type);
    const isVideo = kind !== "image"; // Cloudinary stores audio under the "video" resource type
    if (useCloudinary) {
      const res = await new Promise<{ secure_url: string }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              folder: `socialhub/${userId}`,
              resource_type: isVideo ? "video" : "image",
              // don't keep 48-megapixel originals: cap at 2560px; delivery sizes come from f_auto/q_auto/w_ (src/lib/image.ts)
              ...(kind !== "image" ? {} : { transformation: [{ width: 2560, height: 2560, crop: "limit" }] }),
            },
            (err, result) => (err || !result ? reject(err) : resolve(result)),
          )
          .end(buffer);
      });
      urls.push(res.secure_url);
    } else {
      const name = `${crypto.randomUUID()}.${extensionFor(file.type)}`;
      const dir = path.join(process.cwd(), "public", "uploads");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, name), buffer);
      urls.push(`/uploads/${name}`);
    }
  }
  return { urls };
});
