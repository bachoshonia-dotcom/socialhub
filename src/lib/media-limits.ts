/** Upload limits shared by the server route, the signed direct-upload flow and the web client. */
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp", "image/avif": "avif" };
export const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
/** Voice messages: browsers record webm/opus (Chrome, Firefox) or mp4/aac (Safari); the app records m4a. */
export const AUDIO_TYPES: Record<string, string> = {
  "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/m4a": "m4a", "audio/x-m4a": "m4a",
  "audio/aac": "aac", "audio/mpeg": "mp3", "audio/wav": "wav",
};
export const MAX_IMAGE = 10 * 1024 * 1024;
export const MAX_VIDEO = 100 * 1024 * 1024;
export const MAX_AUDIO = 10 * 1024 * 1024;
export const MAX_VOICE_SECONDS = 300;
export const MAX_FILES = 10;

/** "audio/webm;codecs=opus" → "audio/webm" */
export const baseType = (type: string) => type.split(";")[0].trim().toLowerCase();
export type MediaKind = "image" | "video" | "audio";
export function mediaKind(type: string): MediaKind | null {
  const t = baseType(type);
  return t in IMAGE_TYPES ? "image" : t in VIDEO_TYPES ? "video" : t in AUDIO_TYPES ? "audio" : null;
}
export const extensionFor = (type: string) => {
  const t = baseType(type);
  return IMAGE_TYPES[t] ?? VIDEO_TYPES[t] ?? AUDIO_TYPES[t];
};

/** Returns an error message, or null when the file is acceptable. */
export function checkMediaFile(f: { type: string; size: number }): string | null {
  const kind = mediaKind(f.type);
  if (!kind) return "Only JPG, PNG, GIF, WebP, AVIF, MP4, WebM and MOV files are allowed";
  if (kind === "video" && f.size > MAX_VIDEO) return "Video too large (max 100MB)";
  if (kind === "image" && f.size > MAX_IMAGE) return "Image too large (max 10MB)";
  if (kind === "audio" && f.size > MAX_AUDIO) return "Voice message too large (max 10MB)";
  return null;
}
