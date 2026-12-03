import { create } from "zustand";
import type { CallInfo, CallJoin } from "@/types";

export type ActiveCall = { call: CallInfo; join: CallJoin; outgoing: boolean; startedVideo: boolean };

type CallState = {
  /** null = not known yet; false = the server has no LiveKit configured (call buttons hidden) */
  enabled: boolean | null;
  incoming: CallInfo | null;
  active: ActiveCall | null;
  /** last "accepted" / "ended" event for the active call — the call screen reacts to it */
  remoteEvent: { callId: string; type: "accepted" | "ended"; status?: string; at: number } | null;
  setEnabled: (v: boolean) => void;
  setIncoming: (c: CallInfo | null) => void;
  setActive: (a: ActiveCall | null) => void;
  pushRemoteEvent: (e: { callId: string; type: "accepted" | "ended"; status?: string }) => void;
};

export const useCallStore = create<CallState>()((set) => ({
  enabled: null,
  incoming: null,
  active: null,
  remoteEvent: null,
  setEnabled: (enabled) => set({ enabled }),
  setIncoming: (incoming) => set({ incoming }),
  setActive: (active) => set({ active }),
  pushRemoteEvent: (e) => set({ remoteEvent: { ...e, at: Date.now() } }),
}));
