import { create } from "zustand";
import type { UserLite } from "@/types";

export type NewPostEvent = { postId: string; groupId: string | null; pageId: string | null; author: UserLite };
type Presence = { online: boolean; at: number };

type LiveState = {
  /** ticks every 15s so "online" dots expire without a refetch */
  now: number;
  tick: () => void;
  /** realtime presence overrides, newer than whatever lastActiveAt a component was rendered with */
  presence: Record<string, Presence>;
  setPresence: (userId: string, p: Presence) => void;
  /** posts announced via realtime but not yet shown in the feed ("New posts" pill) */
  newPosts: NewPostEvent[];
  addNewPost: (e: NewPostEvent) => void;
  clearNewPosts: (filter?: (e: NewPostEvent) => boolean) => void;
};

export const useLiveStore = create<LiveState>((set) => ({
  now: Date.now(),
  tick: () => set({ now: Date.now() }),
  presence: {},
  setPresence: (userId, p) => set((s) => ({ presence: { ...s.presence, [userId]: p } })),
  newPosts: [],
  addNewPost: (e) => set((s) => (s.newPosts.some((p) => p.postId === e.postId) ? s : { newPosts: [e, ...s.newPosts].slice(0, 50) })),
  clearNewPosts: (filter) => set((s) => ({ newPosts: filter ? s.newPosts.filter((p) => !filter(p)) : [] })),
}));
