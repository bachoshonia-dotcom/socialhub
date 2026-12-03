"use client";
import { useEffect } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Phone, PhoneOff, Video } from "lucide-react";
import { useMe } from "@/hooks/use-me";
import { useOnReconnect, useRealtime } from "@/hooks/use-realtime";
import { useCallStore } from "@/stores/call-store";
import { startRingtone } from "@/lib/call-sounds";
import { api } from "@/lib/utils";
import { UserAvatar } from "@/components/shared/user-avatar";
import type { CallInfo, CallJoin } from "@/types";

// LiveKit (~200 kB) is only downloaded when a call actually starts
const CallScreen = dynamic(() => import("./call-screen").then((m) => m.CallScreen), { ssr: false });

type CallEvent =
  | { type: "incoming"; call: CallInfo }
  | { type: "outgoing"; callId: string }
  | { type: "accepted"; callId: string; by: string }
  | { type: "ended"; callId: string; status: string };

/** Starts a call from anywhere (chat header, call log "Call back"). */
export async function startCall(conversationId: string, video: boolean) {
  const { active, setActive } = useCallStore.getState();
  if (active) return toast.error("You're already in a call");
  try {
    const res = await api<{ call: CallInfo; join: CallJoin }>("/api/calls", "POST", { conversationId, video });
    // if they were already calling me, the server answered that call instead of starting a new one
    setActive({ call: res.call, join: res.join, outgoing: res.call.status === "ringing", startedVideo: video });
  } catch (e) {
    toast.error((e as Error).message);
  }
}

export async function acceptCall(call: CallInfo, withVideo: boolean) {
  const { setIncoming, setActive } = useCallStore.getState();
  setIncoming(null);
  try {
    const res = await api<{ call: CallInfo; join: CallJoin }>(`/api/calls/${call.id}/accept`);
    setActive({ call: res.call, join: res.join, outgoing: false, startedVideo: withVideo });
  } catch (e) {
    toast.error((e as Error).message);
  }
}

export function declineCall(call: CallInfo) {
  useCallStore.getState().setIncoming(null);
  api(`/api/calls/${call.id}/decline`).catch(() => {});
}

/**
 * Mounted once in the main layout: listens for call events on my channel, rings, and shows the
 * call screen. Calls work from every page, and the call keeps going while you browse.
 */
export function CallManager() {
  const { me } = useMe();
  const { incoming, active, setIncoming, setEnabled, pushRemoteEvent } = useCallStore();

  // is calling configured, and is someone ringing me right now (page was reloaded mid-ring)?
  const refresh = () =>
    api<{ enabled: boolean; incoming: CallInfo[] }>("/api/calls", "GET")
      .then((r) => {
        setEnabled(r.enabled);
        const s = useCallStore.getState();
        if (r.incoming[0] && !s.active && !s.incoming) s.setIncoming(r.incoming[0]);
      })
      .catch(() => {});
  useEffect(() => {
    if (me) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);
  useOnReconnect(refresh);

  useRealtime(me ? `private-user-${me.id}` : null, ["call"], (_e, data) => {
    const ev = data as CallEvent;
    const s = useCallStore.getState();
    if (ev.type === "incoming") {
      if (s.active) {
        // already on a call: don't ring over it, just let them know
        toast(`${ev.call.caller.name} is calling you`);
        return;
      }
      s.setIncoming(ev.call);
    } else if (ev.type === "accepted" || ev.type === "ended") {
      // answered/declined on another device, or the caller gave up
      if (s.incoming?.id === ev.callId) {
        s.setIncoming(null);
        if (ev.type === "ended" && ev.status === "missed") toast(`Missed call from ${s.incoming.caller.name}`);
      }
      if (s.active?.call.id === ev.callId) pushRemoteEvent({ callId: ev.callId, type: ev.type, status: ev.type === "ended" ? ev.status : undefined });
    }
  });

  return (
    <>
      {incoming && !active && <IncomingCall call={incoming} />}
      {active && <CallScreen key={active.call.id} />}
    </>
  );
}

function IncomingCall({ call }: { call: CallInfo }) {
  const setIncoming = useCallStore((s) => s.setIncoming);

  useEffect(() => {
    const stop = startRingtone();
    // flash the tab title so a background tab is noticed
    const title = document.title;
    const flash = setInterval(() => (document.title = document.title === title ? `📞 ${call.caller.name} is calling…` : title), 1000);
    // stop ringing once the caller's own timeout has passed
    const left = new Date(call.createdAt).getTime() + call.ringTimeoutMs - Date.now();
    const timeout = setTimeout(() => setIncoming(null), Math.max(0, left) + 2000);
    let notification: Notification | null = null;
    if (document.visibilityState !== "visible" && "Notification" in window && Notification.permission === "granted") {
      notification = new Notification(call.caller.name, { body: call.video ? "Incoming video call" : "Incoming voice call", tag: call.id });
      notification.onclick = () => window.focus();
    }
    return () => {
      stop();
      clearInterval(flash);
      clearTimeout(timeout);
      document.title = title;
      notification?.close();
    };
  }, [call, setIncoming]);

  return (
    <div className="fixed inset-x-0 top-3 z-[70] flex justify-center px-3 sm:inset-x-auto sm:right-4 sm:top-16" role="alertdialog" aria-label={`Incoming call from ${call.caller.name}`}>
      <div className="w-full max-w-sm animate-in fade-in slide-in-from-top-4 rounded-2xl border bg-card p-4 shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="relative">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/40" />
            <UserAvatar user={call.caller} className="relative h-14 w-14" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{call.caller.name}</p>
            <p className="text-sm text-muted-foreground">{call.video ? "Incoming video call…" : "Incoming voice call…"}</p>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            onClick={() => declineCall(call)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-2.5 font-semibold text-white hover:bg-red-600"
          >
            <PhoneOff className="h-5 w-5" /> Decline
          </button>
          {call.video && (
            <button
              onClick={() => acceptCall(call, false)}
              title="Answer without video"
              className="flex items-center justify-center rounded-xl bg-secondary px-3 py-2.5 hover:bg-secondary/80"
            >
              <Phone className="h-5 w-5" />
            </button>
          )}
          <button
            onClick={() => acceptCall(call, call.video)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 font-semibold text-white hover:bg-emerald-600"
          >
            {call.video ? <Video className="h-5 w-5" /> : <Phone className="h-5 w-5" />} Answer
          </button>
        </div>
      </div>
    </div>
  );
}
