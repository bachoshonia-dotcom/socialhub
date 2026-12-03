/** Upload limits shared by the server route, the signed direct-upload flow and the web client. */
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp", "image/avif": "avif" };
export const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
export const MAX_IMAGE = 10 * 1024 * 1024;
export const MAX_VIDEO = 100 * 1024 * 1024;
export const MAX_FILES = 10;

/** Returns an error message, or null when the file is acceptable. */
export function checkMediaFile(f: { type: string; size: number }): string | null {
  const isVideo = f.type in VIDEO_TYPES;
  if (!(f.type in IMAGE_TYPES) && !isVideo) return "Only JPG, PNG, GIF, WebP, AVIF, MP4, WebM and MOV files are allowed";
  if (f.size > (isVideo ? MAX_VIDEO : MAX_IMAGE)) return isVideo ? "Video too large (max 100MB)" : "Image too large (max 10MB)";
  return null;
}
