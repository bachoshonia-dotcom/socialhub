import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-6 w-6 animate-spin text-brand", className)} />;
}
export function PageSpinner() {
  return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>;
}
