import { History } from "lucide-react";
import { Feed } from "@/components/feed/feed";

export const metadata = { title: "Memories" };

export default function MemoriesPage() {
  return (
    <main className="mx-auto max-w-[680px] space-y-4 px-0 py-4 sm:px-4">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-500 to-brand p-6 text-white">
          <History className="mb-2 h-10 w-10" />
          <h1 className="text-2xl font-bold">Memories</h1>
          <p className="text-white/85">Look back at your posts from previous years — on this day and beyond.</p>
        </div>
      </div>
      <Feed query="type=memories" emptyTitle="No memories yet" emptyText="Posts older than a year will show up here." />
    </main>
  );
}
