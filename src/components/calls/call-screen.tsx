"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ConnectionState,
  LocalVideoTrack,
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
import { toast } from "sonner";
import { Mic, MicOff, PhoneOff, SwitchCamera, Video, VideoOff, Volume2 } from "lucide-react";
import { useCallStore } from "@/stores/call-store";
import { playHangup, startRingback } from "@/lib/call-sounds";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn } from "@/lib/utils";

type Phase = "connecting" | "ringing" | "live" | "reconnecting" | "ended";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const endMessages: Record<string, string> = {
  missed: "No answer",
  declined: "Call declined",
  ended: "Call ended",
};

/**
 * The in-call screen (full screen, on top of everything). Joins the call's LiveKit room, publishes
 * mic (+ camera for video calls) and shows the other person. Hanging up — from either side — goes
 * through our API, which closes the room and posts the call log to the chat.
 */
export function CallScreen() {
  const active = useCallStore((s) => s.active)!;
  const remoteEvent = useCallStore((s) => s.remoteEvent);
  const { call, join, outgoing } = active;

  const [phase, setPhase] = useState<Phase>(outgoing ? "ringing" : "connecting");
  const [endText, setEndText] = useState("");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(active.startedVideo);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const [remoteMicOff, setRemoteMicOff] = useState(false);
  const [needsAudioTap, setNeedsAudioTap] = useState(false);
  const [canFlip, setCanFlip] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const remoteVideoEl = useRef<HTMLVideoElement>(null);
  const localVideoEl = useRef<HTMLVideoElement>(null);
  const audioBox = useRef<HTMLDivElement>(null);
  const liveSince = useRef<number | null>(null);
  const facing = useRef<"user" | "environment">("user");
  const closed = useRef(false);

  const close = useCallback((text: string, notifyServer: boolean) => {
    if (closed.current) return;
    closed.current = true;
    if (notifyServer) fetch(`/api/calls/${call.id}/end`, { method: "POST" }).catch(() => {});
    roomRef.current?.disconnect();
    playHangup();
    setEndText(text);
    setPhase("ended");
    setTimeout(() => useCallStore.getState().setActive(null), 1400);
  }, [call.id]);

  // ── connect ──
  useEffect(() => {
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    let cancelled = false; // React dev mode mounts effects twice — the first room must not end the call

    const attachRemote = (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Video && remoteVideoEl.current) {
        track.attach(remoteVideoEl.current);
        setRemoteVideo(!track.isMuted);
      } else if (track.kind === Track.Kind.Audio && audioBox.current) {
        audioBox.current.appendChild(track.attach());
      }
    };
    const goLive = () => {
      if (liveSince.current) return;
      liveSince.current = Date.now();
      setPhase("live");
    };

    room
      .on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => attachRemote(track))
      .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
        track.detach().forEach((el) => el !== remoteVideoEl.current && el.remove());
        if (track.kind === Track.Kind.Video) setRemoteVideo(false);
      })
      .on(RoomEvent.TrackMuted, (pub, p) => {
        if (p.isLocal) return;
        if (pub.kind === Track.Kind.Video) setRemoteVideo(false);
        if (pub.kind === Track.Kind.Audio) setRemoteMicOff(true);
      })
      .on(RoomEvent.TrackUnmuted, (pub, p) => {
        if (p.isLocal) return;
        if (pub.kind === Track.Kind.Video) setRemoteVideo(true);
        if (pub.kind === Track.Kind.Audio) setRemoteMicOff(false);
      })
      .on(RoomEvent.ParticipantConnected, goLive)
      // 1:1 call: when the other person leaves the room, the call is over
      .on(RoomEvent.ParticipantDisconnected, (_p: RemoteParticipant) => close("Call ended", true))
      .on(RoomEvent.Reconnecting, () => setPhase("reconnecting"))
      .on(RoomEvent.Reconnected, () => setPhase(liveSince.current ? "live" : outgoing ? "ringing" : "connecting"))
      .on(RoomEvent.Disconnected, () => close("Call ended", true))
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setNeedsAudioTap(!room.canPlaybackAudio))
      .on(RoomEvent.LocalTrackPublished, (pub) => {
        if (pub.source === Track.Source.Camera && pub.videoTrack && localVideoEl.current) pub.videoTrack.attach(localVideoEl.current);
      });

    (async () => {
      try {
        await room.connect(join.url, join.token);
      } catch {
        if (cancelled) return;
        toast.error("Couldn't connect the call. Check your connection.");
        return close("Call failed", true);
      }
      if (cancelled) return;
      try {
        await room.localParticipant.setMicrophoneEnabled(true);
      } catch {
        if (cancelled) return;
        toast.error("Allow microphone access to make calls");
        return close("Microphone blocked", true);
      }
      if (active.startedVideo) {
        await room.localParticipant.setCameraEnabled(true, { facingMode: "user" }).catch(() => {
          setCamOn(false);
          toast.error("Camera unavailable — continuing with voice");
        });
      }
      Room.getLocalDevices("videoinput").then((d) => setCanFlip(d.length > 1)).catch(() => {});
      setNeedsAudioTap(!room.canPlaybackAudio);
      // the other person may already be in the room (I'm answering)
      room.remoteParticipants.forEach((p) => {
        goLive();
        p.trackPublications.forEach((pub: RemoteTrackPublication) => pub.track && attachRemote(pub.track));
      });
      if (!outgoing && room.state === ConnectionState.Connected && !room.remoteParticipants.size) setPhase("connecting");
    })();

    return () => {
      cancelled = true;
      room.removeAllListeners();
      room.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── outgoing: ringback tone + give up after the ring timeout ──
  useEffect(() => {
    if (phase !== "ringing") return;
    const stop = startRingback();
    const left = new Date(call.createdAt).getTime() + call.ringTimeoutMs - Date.now();
    const t = setTimeout(() => close("No answer", true), Math.max(5_000, left));
    return () => {
      stop();
      clearTimeout(t);
    };
  }, [phase, call, close]);

  // ── the other side answered / hung up / declined (via our API) ──
  useEffect(() => {
    if (!remoteEvent || remoteEvent.callId !== call.id) return;
    if (remoteEvent.type === "ended") close(endMessages[remoteEvent.status ?? "ended"] ?? "Call ended", false);
    else if (remoteEvent.type === "accepted" && phase === "ringing") setPhase("connecting");
  }, [remoteEvent, call.id, close, phase]);

  // ── call timer ──
  useEffect(() => {
    if (phase !== "live") return;
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - (liveSince.current ?? Date.now())) / 1000)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // closing the tab hangs up (sendBeacon survives the page unload)
  useEffect(() => {
    const bye = () => !closed.current && navigator.sendBeacon(`/api/calls/${call.id}/end`);
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, [call.id]);

  async function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    await roomRef.current?.localParticipant.setMicrophoneEnabled(next).catch(() => setMicOn(!next));
  }
  async function toggleCam() {
    const next = !camOn;
    setCamOn(next);
    try {
      await roomRef.current?.localParticipant.setCameraEnabled(next, { facingMode: facing.current });
    } catch {
      setCamOn(false);
      toast.error("Camera unavailable");
    }
  }
  async function flip() {
    const pub = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera);
    const track = pub?.videoTrack;
    if (!(track instanceof LocalVideoTrack)) return;
    facing.current = facing.current === "user" ? "environment" : "user";
    await track.restartTrack({ facingMode: facing.current }).catch(() => toast.error("Couldn't switch camera"));
  }

  const status =
    phase === "ended" ? endText
    : phase === "ringing" ? "Ringing…"
    : phase === "connecting" ? "Connecting…"
    : phase === "reconnecting" ? "Reconnecting…"
    : fmt(seconds);

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-neutral-950 text-white" role="dialog" aria-label={`Call with ${call.peer.name}`}>
      <div ref={audioBox} hidden />

      {/* remote video (or avatar) */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        <video ref={remoteVideoEl} autoPlay playsInline className={cn("absolute inset-0 h-full w-full object-cover", !remoteVideo && "hidden")} />
        {!remoteVideo && (
          <div className="flex flex-col items-center gap-4 px-6 text-center">
            <span className="relative">
              {(phase === "ringing" || phase === "connecting") && <span className="absolute -inset-3 animate-ping rounded-full bg-white/10" />}
              <UserAvatar user={call.peer} className="relative h-28 w-28 text-3xl" />
            </span>
            <div>
              <p className="text-2xl font-semibold">{call.peer.name}</p>
              <p className="mt-1 text-white/70" aria-live="polite">{status}</p>
              {remoteMicOff && phase === "live" && <p className="mt-1 text-sm text-white/60">🔇 {call.peer.name.split(" ")[0]} is muted</p>}
            </div>
          </div>
        )}
        {remoteVideo && (
          <div className="absolute left-0 right-0 top-0 bg-gradient-to-b from-black/60 to-transparent p-4">
            <p className="font-semibold">{call.peer.name}</p>
            <p className="text-sm text-white/80">{status}</p>
          </div>
        )}

        {/* my camera (picture-in-picture) */}
        <video
          ref={localVideoEl}
          autoPlay
          playsInline
          muted
          className={cn(
            "absolute bottom-4 right-4 h-40 w-28 rounded-2xl border border-white/20 bg-black object-cover shadow-xl sm:h-48 sm:w-36",
            facing.current === "user" && "-scale-x-100",
            !camOn && "hidden",
          )}
        />

        {needsAudioTap && (
          <button
            onClick={() => roomRef.current?.startAudio().then(() => setNeedsAudioTap(false))}
            className="absolute top-20 flex items-center gap-2 rounded-full bg-white px-4 py-2 font-semibold text-black shadow-lg"
          >
            <Volume2 className="h-5 w-5" /> Tap to hear audio
          </button>
        )}
      </div>

      {/* controls */}
      <div className="flex items-center justify-center gap-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
        <Control label={micOn ? "Mute" : "Unmute"} onClick={toggleMic} active={!micOn} disabled={phase === "ended"}>
          {micOn ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
        </Control>
        <Control label={camOn ? "Turn camera off" : "Turn camera on"} onClick={toggleCam} active={!camOn} disabled={phase === "ended"}>
          {camOn ? <Video className="h-6 w-6" /> : <VideoOff className="h-6 w-6" />}
        </Control>
        {camOn && canFlip && (
          <Control label="Switch camera" onClick={flip} disabled={phase === "ended"}>
            <SwitchCamera className="h-6 w-6" />
          </Control>
        )}
        <button
          onClick={() => close(phase === "ringing" ? "Call cancelled" : "Call ended", true)}
          disabled={phase === "ended"}
          aria-label="Hang up"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500 shadow-lg transition hover:bg-red-600 disabled:opacity-50"
        >
          <PhoneOff className="h-7 w-7" />
        </button>
      </div>
    </div>
  );
}

function Control({ label, onClick, active, disabled, children }: { label: string; onClick: () => void; active?: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-14 w-14 items-center justify-center rounded-full transition disabled:opacity-50",
        active ? "bg-white text-black" : "bg-white/15 hover:bg-white/25",
      )}
    >
      {children}
    </button>
  );
}
