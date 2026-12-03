import { create } from "zustand";
import type { Post, StoryGroup } from "@/types";

export type ComposerOptions = { groupId?: string; pageId?: string; focus?: "media" | "feeling" | "checkin" | "tag"; onCreated?: () => void };

type UIState = {
  composer: ComposerOptions | null;
  openComposer: (opts?: ComposerOptions) => void;
  closeComposer: () => void;

  editingPost: Post | null;
  setEditingPost: (p: Post | null) => void;

  sharingPost: Post | null;
  setSharingPost: (p: Post | null) => void;

  storyViewer: { groups: StoryGroup[]; index: number } | null;
  openStories: (groups: StoryGroup[], index: number) => void;
  closeStories: () => void;

  storyCreatorOpen: boolean;
  setStoryCreatorOpen: (v: boolean) => void;

  feedVersion: number;
  bumpFeed: () => void;
};

export const useUIStore = create<UIState>((set) => ({
  composer: null,
  openComposer: (opts = {}) => set({ composer: opts }),
  closeComposer: () => set({ composer: null }),
  editingPost: null,
  setEditingPost: (p) => set({ editingPost: p }),
  sharingPost: null,
  setSharingPost: (p) => set({ sharingPost: p }),
  storyViewer: null,
  openStories: (groups, index) => set({ storyViewer: { groups, index } }),
  closeStories: () => set({ storyViewer: null }),
  storyCreatorOpen: false,
  setStoryCreatorOpen: (v) => set({ storyCreatorOpen: v }),
  feedVersion: 0,
  bumpFeed: () => set((s) => ({ feedVersion: s.feedVersion + 1 })),
}));
