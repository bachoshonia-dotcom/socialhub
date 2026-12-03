"use client";
import { useEffect, useRef } from "react";
import { onStatus, subscribe } from "@/lib/realtime-client";

/** Subscribe to realtime events on a channel (`events` filters by name; empty = all). */
export function useRealtime(channel: string | null, events: string[], cb: (event: string, data: any) => void) {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  const eventsKey = events.join(",");
  useEffect(() => {
    if (!channel) return;
    const wanted = eventsKey ? eventsKey.split(",") : null;
    return subscribe(channel, (event, data) => {
      if (!wanted || wanted.includes(event)) cbRef.current(event, data);
    });
  }, [channel, eventsKey]);
}

/** Runs `cb` after the realtime connection comes back, so components can refetch anything they missed. */
export function useOnReconnect(cb: () => void) {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => onStatus((_s, reconnected) => { if (reconnected) cbRef.current(); }), []);
}
