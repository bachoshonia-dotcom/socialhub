"use client";
import { m } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Illustration, type IllustrationKind } from "./illustrations";

/**
 * Friendly empty state: floating illustration, title, hint and an optional call to action.
 * Pass `illustration`; `icon` is kept for backwards compatibility (used when no illustration fits).
 */
export function EmptyState({
  icon: Icon, illustration, title, description, action, compact, className,
}: {
  icon?: LucideIcon; illustration?: IllustrationKind; title: string; description?: React.ReactNode; action?: React.ReactNode; compact?: boolean; className?: string;
}) {
  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={cn(!compact && "card card-static", "flex flex-col items-center px-6 text-center", compact ? "py-6" : "py-12", className)}
    >
      {illustration ? (
        <Illustration kind={illustration} className={cn("animate-float", compact ? "h-28 w-36" : "h-40 w-52")} />
      ) : Icon ? (
        <div className="mb-2 rounded-full bg-brand/10 p-5 text-brand"><Icon className="h-9 w-9" /></div>
      ) : null}
      <h3 className={cn("mt-3 font-display font-bold tracking-tight", compact ? "text-base" : "text-xl")}>{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </m.div>
  );
}
