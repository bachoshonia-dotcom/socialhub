/**
 * Image optimization for user media. Uploads live on Cloudinary in production, so we ask its CDN
 * for the right size and the best format the browser supports (AVIF/WebP) with auto quality:
 *   https://res.cloudinary.com/<cloud>/image/upload/f_auto,q_auto,c_limit,w_800/<id>.jpg
 * Other URLs (seed data, local dev uploads) pass through unchanged.
 */
const CLD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
export const IMAGE_WIDTHS = [320, 480, 640, 828, 1080, 1440, 1920] as const;

export const isCloudinary = (src?: string | null) => !!src && CLD.test(src);

export function cld(src: string, width: number) {
  const m = src.match(CLD);
  if (!m) return src;
  return `${m[1]}f_auto,q_auto,c_limit,w_${width}/${m[2]}`;
}

/** srcset for a responsive <img> (only for Cloudinary URLs). */
export function cldSrcSet(src: string, maxWidth = 1920) {
  if (!isCloudinary(src)) return undefined;
  return IMAGE_WIDTHS.filter((w) => w <= maxWidth).map((w) => `${cld(src, w)} ${w}w`).join(", ");
}
