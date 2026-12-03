"use client";
import { m } from "framer-motion";

const COLORS = ["#F43F5E", "#FB7185", "#F59E0B", "#1877F2", "#8B5CF6", "#EC4899"];

/**
 * Particle explosion around the parent's centre (the parent must be `relative`).
 * Mount it with a changing `key` to replay: `{burst > 0 && <Burst key={burst} />}`.
 */
export function Burst({ count = 14, radius = 46, hearts = true }: { count?: number; radius?: number; hearts?: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-0 w-0">
      {/* expanding ring */}
      <m.span
        className="absolute -left-6 -top-6 h-12 w-12 rounded-full border-[3px] border-rose-400"
        initial={{ scale: 0.2, opacity: 1 }}
        animate={{ scale: 2.2, opacity: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      />
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 2 ? 0.2 : 0);
        const dist = radius * (i % 2 ? 0.75 : 1);
        const color = COLORS[i % COLORS.length];
        const heart = hearts && i % 3 === 0;
        return (
          <m.span
            key={i}
            className="absolute"
            style={{ left: -6, top: -6 }}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: [0, 1.15, 0], opacity: [1, 1, 0] }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            {heart ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill={color}><path d="M12 21s-7.5-4.6-10-9.2C.3 8.4 2.2 4 6.3 4c2.3 0 3.9 1.3 5.7 3.4C13.8 5.3 15.4 4 17.7 4 21.8 4 23.7 8.4 22 11.8 19.5 16.4 12 21 12 21z" /></svg>
            ) : (
              <span className="block h-2.5 w-2.5 rounded-full" style={{ background: color }} />
            )}
          </m.span>
        );
      })}
    </span>
  );
}

/** Big heart that pops over a photo on double-tap (Instagram-style). */
export function HeartPop() {
  return (
    <m.span
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: 0.9, times: [0, 0.15, 0.7, 1] }}
    >
      <m.svg
        width="110"
        height="110"
        viewBox="0 0 24 24"
        className="drop-shadow-[0_8px_24px_rgba(244,63,94,0.55)]"
        initial={{ scale: 0, rotate: -12 }}
        animate={{ scale: [0, 1.25, 0.95, 1.05, 1], rotate: [-12, 6, 0] }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <defs>
          <linearGradient id="heart-pop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FB7185" />
            <stop offset="1" stopColor="#E11D48" />
          </linearGradient>
        </defs>
        <path fill="url(#heart-pop)" d="M12 21s-7.5-4.6-10-9.2C.3 8.4 2.2 4 6.3 4c2.3 0 3.9 1.3 5.7 3.4C13.8 5.3 15.4 4 17.7 4 21.8 4 23.7 8.4 22 11.8 19.5 16.4 12 21 12 21z" />
      </m.svg>
    </m.span>
  );
}
