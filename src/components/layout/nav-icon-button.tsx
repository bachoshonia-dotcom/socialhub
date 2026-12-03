"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

export const NavIconButton = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; count?: number; label: string }>(
  ({ active, count, label, className, children, ...props }, ref) => (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      className={cn(
        "relative flex h-10 w-10 items-center justify-center rounded-full bg-secondary transition-all duration-200 hover:scale-105 hover:bg-accent active:scale-95 [&_svg]:h-5 [&_svg]:w-5",
        active && "bg-brand/10 text-brand dark:bg-brand/20",
        className,
      )}
      {...props}
    >
      {children}
      {!!count && count > 0 && (
        <span key={count} className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white ring-2 ring-card animate-in zoom-in-50 duration-300">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  ),
);
NavIconButton.displayName = "NavIconButton";
