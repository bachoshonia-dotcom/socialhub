"use client";
import { useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { HeartPop } from "@/components/motion/burst";
import { cn } from "@/lib/utils";
import { SafeImg } from "@/components/shared/safe-img";

/**
 * Photo grid (1–5+) with lightbox. Big, rounded, inset in the card.
 * Double-tap / double-click a photo → `onDoubleTap` (used for ❤️ "Love") with a heart pop.
 */
export function PostImages({ images, onDoubleTap }: { images: string[]; onDoubleTap?: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [pop, setPop] = useState(0);
  const clickTimer = useRef<ReturnType<typeof setTimeout>>();
  if (!images.length) return null;
  const shown = images.slice(0, 5);
  const extra = images.length - 5;
  const n = shown.length;

  const grid =
    n === 1 ? "grid-cols-1" : n === 2 ? "grid-cols-2" : n === 3 ? "grid-cols-2 grid-rows-2" : n === 4 ? "grid-cols-2 grid-rows-2" : "grid-cols-6 grid-rows-2";
  const cell = (i: number) =>
    n === 3 && i === 0 ? "row-span-2" : n >= 5 ? (i < 2 ? "col-span-3" : "col-span-2") : "";

  // single click opens the lightbox, a quick second click is a "double-tap like"
  function onClick(i: number) {
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
      clickTimer.current = undefined;
      if (onDoubleTap) {
        setPop((p) => p + 1);
        onDoubleTap();
      }
      return;
    }
    clickTimer.current = setTimeout(() => { clickTimer.current = undefined; setOpen(i); }, onDoubleTap ? 260 : 0);
  }

  return (
    <>
      <div className="relative px-3 pb-1">
        <div className={cn("grid gap-1 overflow-hidden rounded-2xl", grid, n === 1 ? "" : n >= 3 ? "aspect-square sm:aspect-[4/3]" : "aspect-[4/3]")}>
          {shown.map((src, i) => (
            <button key={i} onClick={() => onClick(i)} className={cn("group relative overflow-hidden bg-gradient-to-br from-secondary to-muted", cell(i), n === 1 && "min-h-[240px]")} aria-label={`Open photo ${i + 1}`}>
              <SafeImg
                src={src}
                alt=""
                maxWidth={n === 1 ? 1440 : 828}
                sizes={n === 1 ? "(max-width: 680px) 100vw, 680px" : "(max-width: 680px) 50vw, 340px"}
                className={cn(
                  "h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]",
                  n === 1 && "max-h-[720px] min-h-[240px]",
                )}
              />
              {i === 4 && extra > 0 && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 font-display text-4xl font-bold text-white backdrop-blur-[2px]">+{extra}</span>
              )}
            </button>
          ))}
        </div>
        <AnimatePresence>{pop > 0 && <HeartPop key={pop} />}</AnimatePresence>
      </div>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-5xl border-0 bg-black p-0">
          <DialogTitle className="sr-only">Photo</DialogTitle>
          {open !== null && (
            <div className="relative flex h-[85vh] items-center justify-center">
              <SafeImg src={images[open]} alt="" priority maxWidth={1920} sizes="100vw" className="max-h-full max-w-full object-contain" />
              {images.length > 1 && (
                <>
                  <button className="absolute left-3 rounded-full bg-white/15 p-3 text-white backdrop-blur transition hover:scale-105 hover:bg-white/25" onClick={() => setOpen((open - 1 + images.length) % images.length)}><ChevronLeft /></button>
                  <button className="absolute right-3 rounded-full bg-white/15 p-3 text-white backdrop-blur transition hover:scale-105 hover:bg-white/25" onClick={() => setOpen((open + 1) % images.length)}><ChevronRight /></button>
                  <span className="absolute bottom-3 rounded-full bg-black/60 px-3 py-1 text-sm text-white backdrop-blur">{open + 1} / {images.length}</span>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
