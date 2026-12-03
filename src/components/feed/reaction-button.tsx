"use client";
import { useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { ThumbsUp } from "lucide-react";
import { REACTIONS, reactionMeta } from "@/lib/constants";
import { Burst } from "@/components/motion/burst";
import { cn } from "@/lib/utils";

/** Like button with a hover / long-press reaction picker (👍❤️😆😮😢😡) and a burst animation on react. */
export function ReactionButton({ current, onReact }: { current: string | null; onReact: (type: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [burst, setBurst] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const longPressed = useRef(false);
  const meta = reactionMeta(current);

  const show = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(true), 450); };
  const hide = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), 300); };
  const react = (type: string | null) => {
    if (type) setBurst((b) => b + 1);
    onReact(type);
  };

  return (
    <div className="relative flex-1" onMouseEnter={show} onMouseLeave={hide}>
      <AnimatePresence>
        {open && (
          <m.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="glass absolute -top-[60px] left-0 z-20 flex gap-0.5 rounded-full border px-2 py-1.5 shadow-lift"
          >
            {REACTIONS.map((r, i) => (
              <m.button
                key={r.type}
                title={r.label}
                aria-label={r.label}
                initial={{ opacity: 0, y: 14, scale: 0.4 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 600, damping: 18, delay: i * 0.03 }}
                whileHover={{ scale: 1.4, y: -8 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => { setOpen(false); react(r.type); }}
                className="origin-bottom px-0.5 text-[32px] leading-none"
              >
                {r.emoji}
              </m.button>
            ))}
          </m.div>
        )}
      </AnimatePresence>
      <m.button
        whileTap={{ scale: 0.92 }}
        onClick={() => {
          if (longPressed.current) { longPressed.current = false; return; }
          setOpen(false);
          react(current ? null : "LIKE");
        }}
        onTouchStart={() => { longPressed.current = false; timer.current = setTimeout(() => { longPressed.current = true; setOpen(true); }, 450); }}
        onTouchEnd={() => clearTimeout(timer.current)}
        aria-pressed={!!current}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-[15px] font-semibold text-muted-foreground transition-colors hover:bg-secondary",
          meta?.color,
        )}
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          {/* the icon re-mounts on change, so it "pops" */}
          <m.span
            key={current ?? "none"}
            initial={current ? { scale: 0.3, rotate: -25 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 520, damping: 14 }}
            className="flex"
          >
            {meta && current !== "LIKE" ? <span className="text-xl leading-none">{meta.emoji}</span> : <ThumbsUp className={cn("h-5 w-5", current === "LIKE" && "fill-current")} />}
          </m.span>
          {burst > 0 && <Burst key={burst} />}
        </span>
        {meta?.label ?? "Like"}
      </m.button>
    </div>
  );
}
