"use client";
import { useState } from "react";
import { cld, cldSrcSet, isCloudinary } from "@/lib/image";
import { cn } from "@/lib/utils";

type Props = React.ImgHTMLAttributes<HTMLImageElement> & {
  /** largest rendered width in CSS px — caps the srcset and the fallback size (default 1920) */
  maxWidth?: number;
  /** above-the-fold image: load eagerly with high priority */
  priority?: boolean;
};

/**
 * Optimized <img>: Cloudinary images get f_auto/q_auto + a responsive srcset, everything is
 * lazy-loaded and decoded off the main thread unless `priority`. With no src, or if the file fails
 * to load, an empty box with the same classes is rendered, so the styled background (gradient,
 * bg-secondary…) shows instead of a broken-image icon.
 */
export function SafeImg({ src, maxWidth = 1920, priority, sizes, className, style, ...props }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return <span aria-hidden className={cn("block", className)} style={style} />;
  const optimized = isCloudinary(src);
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      src={optimized ? cld(src, Math.min(maxWidth, 1080)) : src}
      srcSet={optimized ? cldSrcSet(src, maxWidth) : undefined}
      sizes={optimized ? sizes ?? `(max-width: 680px) 100vw, ${maxWidth}px` : undefined}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      // @ts-expect-error -- fetchpriority is valid HTML; React 18 types don't know it yet
      fetchpriority={priority ? "high" : undefined}
      onError={() => setFailed(src)}
      className={className}
      style={style}
      {...props}
    />
  );
}
