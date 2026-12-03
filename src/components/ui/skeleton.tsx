import { cn } from "@/lib/utils";

/** Shimmering placeholder (a light sweep instead of a blink). */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("shimmer rounded-xl", className)} {...props} />;
}
