import { LeftSidebar } from "@/components/layout/left-sidebar";
import { RightSidebar } from "@/components/layout/right-sidebar";
import { StoriesBar } from "@/components/stories/stories-bar";
import { CreatePostBox } from "@/components/feed/create-post-box";
import { Feed } from "@/components/feed/feed";

export default function HomePage() {
  return (
    <div className="flex justify-between">
      <LeftSidebar />
      <main className="mx-auto w-full max-w-[680px] space-y-4 px-0 py-4 sm:px-4">
        <StoriesBar />
        <CreatePostBox />
        <Feed emptyTitle="Your feed is empty" emptyText="Add friends or join groups to see posts here." />
      </main>
      <RightSidebar />
    </div>
  );
}
