import { create } from "zustand";
import { persist } from "zustand/middleware";

type ChatState = {
  open: string[];
  minimized: string[];
  openChat: (id: string) => void;
  closeChat: (id: string) => void;
  toggleMinimize: (id: string) => void;
};

/** Floating Messenger windows (bottom-right), Facebook-style. Max 3 open at once. */
export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      open: [],
      minimized: [],
      openChat: (id) =>
        set((s) => ({
          open: s.open.includes(id) ? s.open : [id, ...s.open].slice(0, 3),
          minimized: s.minimized.filter((m) => m !== id),
        })),
      closeChat: (id) => set((s) => ({ open: s.open.filter((o) => o !== id), minimized: s.minimized.filter((m) => m !== id) })),
      toggleMinimize: (id) =>
        set((s) => ({ minimized: s.minimized.includes(id) ? s.minimized.filter((m) => m !== id) : [...s.minimized, id] })),
    }),
    { name: "socialhub-chats" },
  ),
);
