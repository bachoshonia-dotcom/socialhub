import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex h-10 w-10 items-center justify-center rounded-full bg-brand text-xl font-black text-white", className)}>
      S
    </span>
  );
}
