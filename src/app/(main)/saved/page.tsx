import { Bookmark } from "lucide-react";
import { Feed } from "@/components/feed/feed";

export const metadata = { title: "Saved" };

export default function SavedPage() {
  return (
    <main className="mx-auto max-w-[680px] space-y-4 px-0 py-4 sm:px-4">
      <div className="card flex items-center gap-3 p-4">
        <span className="rounded-full bg-fuchsia-500/15 p-3 text-fuchsia-500"><Bookmark className="h-6 w-6" /></span>
        <div><h1 className="text-2xl font-bold">Saved items</h1><p className="text-sm text-muted-foreground">Posts you&apos;ve saved for later.</p></div>
      </div>
      <Feed query="type=saved" emptyTitle="No saved items" emptyText="Save posts using the ··· menu to see them here." />
    </main>
  );
}
