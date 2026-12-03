"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useUIStore } from "@/stores/ui-store";

// Each overlay is its own JS chunk, fetched the first time it's opened instead of on every page load.
const ComposerDialog = dynamic(() => import("@/components/feed/composer-dialog").then((m) => m.ComposerDialog), { ssr: false });
const EditPostDialog = dynamic(() => import("@/components/feed/edit-post-dialog").then((m) => m.EditPostDialog), { ssr: false });
const ShareDialog = dynamic(() => import("@/components/feed/share-dialog").then((m) => m.ShareDialog), { ssr: false });
const StoryViewer = dynamic(() => import("@/components/stories/story-viewer").then((m) => m.StoryViewer), { ssr: false });
const StoryCreator = dynamic(() => import("@/components/stories/story-creator").then((m) => m.StoryCreator), { ssr: false });

/** true once `flag` has been true — keeps the component mounted afterwards so close animations still run. */
function useLatched(flag: boolean) {
  const [on, setOn] = useState(flag);
  if (flag && !on) setOn(true);
  return on || flag;
}

export function LazyOverlays() {
  const composer = useLatched(useUIStore((s) => !!s.composer));
  const editing = useLatched(useUIStore((s) => !!s.editingPost));
  const sharing = useLatched(useUIStore((s) => !!s.sharingPost));
  const stories = useLatched(useUIStore((s) => !!s.storyViewer));
  const creator = useLatched(useUIStore((s) => s.storyCreatorOpen));
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 2500));
    idle(() => preloadOverlays());
  }, []);
  return (
    <>
      {composer && <ComposerDialog />}
      {editing && <EditPostDialog />}
      {sharing && <ShareDialog />}
      {stories && <StoryViewer />}
      {creator && <StoryCreator />}
    </>
  );
}

/** Warm the most-used chunks while the browser is idle, so the first open is instant too. */
function preloadOverlays() {
  import("@/components/feed/composer-dialog");
  import("@/components/stories/story-viewer");
}
