import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-col items-center gap-3 p-16 text-center">
      <p className="text-6xl">🔍</p>
      <h1 className="text-2xl font-bold">This page isn&apos;t available</h1>
      <p className="text-muted-foreground">The link may be broken, or the page may have been removed.</p>
      <Button asChild><Link href="/">Go to News Feed</Link></Button>
    </main>
  );
}
