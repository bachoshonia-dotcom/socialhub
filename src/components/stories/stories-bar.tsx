"use client";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { m } from "framer-motion";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useMe } from "@/hooks/use-me";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import type { StoryGroup } from "@/types";

/** Instagram-style story rings: gradient ring = unseen, grey = seen. Hover zooms the photo and spins the ring. */
export function StoriesBar() {
  const { me } = useMe();
  const { data, isLoading } = useSWR<StoryGroup[]>("/api/stories");
  const openStories = useUIStore((s) => s.openStories);
  const openCreator = useUIStore((s) => s.setStoryCreatorOpen);
  const scroller = useRef<HTMLDivElement>(null);
  const scroll = (d: number) => scroller.current?.scrollBy({ left: d * 320, behavior: "smooth" });
  const [edges, setEdges] = useState({ start: true, end: false });
  const updateEdges = () => {
    const el = scroller.current;
    if (el) setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };
  useEffect(updateEdges, [data]);

  const mineIndex = data?.findIndex((g) => g.user.id === me?.id) ?? -1;
  const mine = mineIndex >= 0 ? data![mineIndex] : null;
  const others = data?.map((g, i) => ({ g, i })).filter(({ g }) => g.user.id !== me?.id) ?? [];

  return (
    <div className="card card-static relative px-2 py-4 sm:px-3">
      <div ref={scroller} onScroll={updateEdges} className="flex snap-x gap-1 overflow-x-auto scroll-smooth px-1 scrollbar-none">
        {/* your story */}
        <div className="relative w-[84px] shrink-0 snap-start">
          <StoryRing
            user={me}
            state={mine ? (mine.allViewed ? "seen" : "new") : "none"}
            onClick={() => (mine ? openStories(data!, mineIndex) : openCreator(true))}
            label="Your story"
            index={0}
          />
          <button
            onClick={() => openCreator(true)}
            aria-label="Create story"
            className="absolute left-[54px] top-[52px] flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-card bg-brand text-white shadow-md transition hover:scale-110 active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={3} />
          </button>
        </div>

        {isLoading && Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex w-[84px] shrink-0 flex-col items-center gap-2"><Skeleton className="h-[74px] w-[74px] rounded-full" /><Skeleton className="h-2.5 w-12 rounded-full" /></div>
        ))}

        {others.map(({ g, i }, n) => (
          <div key={g.user.id} className="w-[84px] shrink-0 snap-start">
            <StoryRing user={g.user} state={g.allViewed ? "seen" : "new"} onClick={() => openStories(data!, i)} label={g.user.name?.split(" ")[0] ?? ""} index={n + 1} />
          </div>
        ))}
      </div>
      {!edges.start && <button onClick={() => scroll(-1)} aria-label="Scroll stories left" className="glass absolute left-1 top-[46px] hidden rounded-full border p-1.5 shadow-md transition hover:scale-110 sm:block"><ChevronLeft className="h-5 w-5" /></button>}
      {!edges.end && <button onClick={() => scroll(1)} aria-label="Scroll stories right" className="glass absolute right-1 top-[46px] hidden rounded-full border p-1.5 shadow-md transition hover:scale-110 sm:block"><ChevronRight className="h-5 w-5" /></button>}
    </div>
  );
}

function StoryRing({
  user, state, onClick, label, index,
}: {
  user: { name?: string | null; avatarUrl?: string | null } | null | undefined;
  state: "new" | "seen" | "none";
  onClick: () => void;
  label: string;
  index: number;
}) {
  return (
    <m.button
      onClick={onClick}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 24, delay: Math.min(index, 8) * 0.03 }}
      whileTap={{ scale: 0.92 }}
      className="group flex w-full flex-col items-center gap-1.5"
    >
      <span className="relative flex h-[78px] w-[78px] items-center justify-center">
        {/* ring layer (spins on hover) */}
        <span
          className={cn(
            "absolute inset-0 rounded-full transition-transform duration-500",
            state === "new" && "bg-story-ring group-hover:animate-spin-slow",
            state === "seen" && "bg-border",
            state === "none" && "border-2 border-dashed border-border",
          )}
        />
        <span className="relative rounded-full bg-card p-[3px]">
          <span className="block overflow-hidden rounded-full">
            <UserAvatar user={user} className="h-[66px] w-[66px] text-lg transition-transform duration-500 ease-out group-hover:scale-110" />
          </span>
        </span>
      </span>
      <span className={cn("w-full truncate text-center text-xs", state === "new" ? "font-semibold" : "text-muted-foreground")}>{label}</span>
    </m.button>
  );
}
