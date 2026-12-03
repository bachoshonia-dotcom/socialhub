import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocalVideoTrack, Room, RoomEvent, Track, type RemoteTrack, type VideoTrack } from "livekit-client";
import { api } from "@/lib/api";
import { setSpeaker, speakerToggleSupported, startCallAudio, stopCallAudio } from "@/lib/livekit-native";
import type { CallInfo, CallJoin } from "@/lib/types";
import { Avatar } from "./ui";
import { CallVideo } from "./call-video";

type Phase = "connecting" | "ringing" | "live" | "reconnecting" | "ended";
export type RemoteCallEvent = { callId: string; type: "accepted" | "ended"; status?: string; at: number };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const endMessages: Record<string, string> = { missed: "No answer", declined: "Call declined", ended: "Call ended" };

/**
 * Full-screen call: joins the call's LiveKit room, publishes the mic (+ camera for video calls)
 * and shows the other person. Same flow as the website's call screen.
 */
export function CallScreen({
  call,
  join,
  outgoing,
  startedVideo,
  remoteEvent,
  onClosed,
}: {
  call: CallInfo;
  join: CallJoin;
  outgoing: boolean;
  startedVideo: boolean;
  remoteEvent: RemoteCallEvent | null;
  onClosed: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>(outgoing ? "ringing" : "connecting");
  const [endText, setEndText] = useState("");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(startedVideo);
  const [speakerOn, setSpeakerOn] = useState(startedVideo);
  const [remoteVideo, setRemoteVideo] = useState<VideoTrack | null>(null);
  const [localVideo, setLocalVideo] = useState<VideoTrack | null>(null);
  const [remoteMicOff, setRemoteMicOff] = useState(false);
  const [front, setFront] = useState(true);
  const [seconds, setSeconds] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const liveSince = useRef<number | null>(null);
  const closed = useRef(false);

  const close = useCallback(
    (text: string, notifyServer: boolean) => {
      if (closed.current) return;
      closed.current = true;
      if (notifyServer) api(`/api/calls/${call.id}/end`, "POST").catch(() => {});
      roomRef.current?.disconnect();
      stopCallAudio().catch(() => {});
      setEndText(text);
      setPhase("ended");
      setTimeout(onClosed, 1300);
    },
    [call.id, onClosed],
  );

  useEffect(() => {
    let cancelled = false;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    const webAudio: HTMLMediaElement[] = [];

    const attach = (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Video) {
        setRemoteVideo(track as VideoTrack);
      } else if (track.kind === Track.Kind.Audio && Platform.OS === "web") {
        // native plays remote audio by itself; the browser build needs an <audio> element
        const el = track.attach();
        document.body.appendChild(el);
        webAudio.push(el);
      }
    };
    const goLive = () => {
      if (liveSince.current) return;
      liveSince.current = Date.now();
      setPhase("live");
    };

    room
      .on(RoomEvent.TrackSubscribed, (t: RemoteTrack) => attach(t))
      .on(RoomEvent.TrackUnsubscribed, (t: RemoteTrack) => {
        if (t.kind === Track.Kind.Video) setRemoteVideo(null);
        if (Platform.OS === "web") t.detach().forEach((el) => el.remove());
      })
      .on(RoomEvent.TrackMuted, (pub, p) => {
        if (p.isLocal) return;
        if (pub.kind === Track.Kind.Video) setRemoteVideo(null);
        if (pub.kind === Track.Kind.Audio) setRemoteMicOff(true);
      })
      .on(RoomEvent.TrackUnmuted, (pub, p) => {
        if (p.isLocal) return;
        if (pub.kind === Track.Kind.Video && pub.track) setRemoteVideo(pub.track as VideoTrack);
        if (pub.kind === Track.Kind.Audio) setRemoteMicOff(false);
      })
      .on(RoomEvent.LocalTrackPublished, (pub) => {
        if (pub.source === Track.Source.Camera && pub.videoTrack) setLocalVideo(pub.videoTrack);
      })
      .on(RoomEvent.LocalTrackUnpublished, (pub) => {
        if (pub.source === Track.Source.Camera) setLocalVideo(null);
      })
      .on(RoomEvent.ParticipantConnected, goLive)
      .on(RoomEvent.ParticipantDisconnected, () => close("Call ended", true))
      .on(RoomEvent.Reconnecting, () => setPhase("reconnecting"))
      .on(RoomEvent.Reconnected, () => setPhase(liveSince.current ? "live" : outgoing ? "ringing" : "connecting"))
      .on(RoomEvent.Disconnected, () => close("Call ended", true));

    (async () => {
      try {
        await startCallAudio();
        await setSpeaker(startedVideo);
        await room.connect(join.url, join.token);
      } catch {
        if (cancelled) return;
        Alert.alert("Call failed", "Couldn't connect the call. Check your connection.");
        return close("Call failed", true);
      }
      if (cancelled) return;
      try {
        await room.localParticipant.setMicrophoneEnabled(true);
      } catch {
        if (cancelled) return;
        Alert.alert("Microphone", "Allow microphone access in Settings to make calls.");
        return close("Microphone blocked", true);
      }
      if (startedVideo) {
        await room.localParticipant.setCameraEnabled(true, { facingMode: "user" }).catch(() => setCamOn(false));
      }
      room.remoteParticipants.forEach((p) => {
        goLive();
        p.trackPublications.forEach((pub) => pub.track && attach(pub.track as RemoteTrack));
      });
    })();

    return () => {
      cancelled = true;
      room.removeAllListeners();
      room.disconnect();
      webAudio.forEach((el) => el.remove());
      stopCallAudio().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // they answered (their app is still joining the room)
  const answered = remoteEvent?.callId === call.id && remoteEvent.type === "accepted";
  const ringing = phase === "ringing" && !answered;

  // outgoing: give up after the ring timeout
  useEffect(() => {
    if (!ringing) return;
    const left = new Date(call.createdAt).getTime() + call.ringTimeoutMs - Date.now();
    const t = setTimeout(() => close("No answer", true), Math.max(5_000, left));
    return () => clearTimeout(t);
  }, [ringing, call, close]);

  // hung up / declined on the other side
  useEffect(() => {
    if (remoteEvent?.callId === call.id && remoteEvent.type === "ended") close(endMessages[remoteEvent.status ?? "ended"] ?? "Call ended", false);
  }, [remoteEvent, call.id, close]);

  useEffect(() => {
    if (phase !== "live") return;
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - (liveSince.current ?? Date.now())) / 1000)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  async function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    await roomRef.current?.localParticipant.setMicrophoneEnabled(next).catch(() => setMicOn(!next));
  }
  async function toggleCam() {
    const next = !camOn;
    setCamOn(next);
    try {
      await roomRef.current?.localParticipant.setCameraEnabled(next, { facingMode: front ? "user" : "environment" });
      if (next && !speakerOn) toggleSpeaker();
    } catch {
      setCamOn(false);
      Alert.alert("Camera", "Allow camera access in Settings to turn on video.");
    }
  }
  async function flip() {
    const track = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;
    if (!(track instanceof LocalVideoTrack)) return;
    const next = !front;
    setFront(next);
    await track.restartTrack({ facingMode: next ? "user" : "environment" }).catch(() => setFront(!next));
  }
  async function toggleSpeaker() {
    const next = !speakerOn;
    setSpeakerOn(next);
    await setSpeaker(next);
  }

  const status =
    phase === "ended" ? endText
    : ringing ? "Ringing…"
    : phase === "connecting" || phase === "ringing" ? "Connecting…"
    : phase === "reconnecting" ? "Reconnecting…"
    : fmt(seconds);

  return (
    <View style={styles.root} accessibilityLabel={`Call with ${call.peer.name}`}>
      {remoteVideo ? (
        <>
          <CallVideo track={remoteVideo} style={StyleSheet.absoluteFill} zOrder={0} />
          <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
            <Text style={styles.name}>{call.peer.name}</Text>
            <Text style={styles.status}>{status}</Text>
          </View>
        </>
      ) : (
        <View style={styles.center}>
          <Avatar user={call.peer} size={120} />
          <Text style={[styles.name, { fontSize: 26, marginTop: 18 }]}>{call.peer.name}</Text>
          <Text style={[styles.status, { fontSize: 16 }]}>{status}</Text>
          {remoteMicOff && phase === "live" && <Text style={[styles.status, { marginTop: 6 }]}>🔇 {call.peer.name.split(" ")[0]} is muted</Text>}
        </View>
      )}

      {camOn && localVideo && (
        <CallVideo track={localVideo} mirror={front} zOrder={1} style={{ ...styles.pip, bottom: insets.bottom + 120 }} />
      )}

      <View style={[styles.controls, { paddingBottom: insets.bottom + 24 }]}>
        {speakerToggleSupported && (
          <Control icon={speakerOn ? "volume-high" : "volume-medium"} label={speakerOn ? "Speaker off" : "Speaker on"} active={speakerOn} onPress={toggleSpeaker} disabled={phase === "ended"} />
        )}
        <Control icon={camOn ? "videocam" : "videocam-off"} label={camOn ? "Turn camera off" : "Turn camera on"} active={!camOn} onPress={toggleCam} disabled={phase === "ended"} />
        {camOn && <Control icon="camera-reverse" label="Switch camera" onPress={flip} disabled={phase === "ended"} />}
        <Control icon={micOn ? "mic" : "mic-off"} label={micOn ? "Mute" : "Unmute"} active={!micOn} onPress={toggleMic} disabled={phase === "ended"} />
        <Pressable
          onPress={() => close(ringing ? "Call cancelled" : "Call ended", true)}
          disabled={phase === "ended"}
          accessibilityRole="button"
          accessibilityLabel="Hang up"
          style={({ pressed }) => [styles.hangup, { opacity: phase === "ended" ? 0.5 : pressed ? 0.8 : 1 }]}
        >
          <Ionicons name="call" size={30} color="#fff" style={{ transform: [{ rotate: "135deg" }] }} />
        </Pressable>
      </View>
    </View>
  );
}

function Control({ icon, label, onPress, active, disabled }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.control, { backgroundColor: active ? "#fff" : "rgba(255,255,255,0.18)", opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={icon} size={26} color={active ? "#111" : "#fff"} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a0a0a" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  topBar: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: 18, paddingBottom: 14, backgroundColor: "rgba(0,0,0,0.35)" },
  name: { color: "#fff", fontSize: 18, fontWeight: "700", textAlign: "center" },
  status: { color: "rgba(255,255,255,0.75)", fontSize: 14, marginTop: 4, textAlign: "center" },
  pip: { position: "absolute", right: 16, width: 110, height: 160, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  controls: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 14, paddingTop: 16 },
  control: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  hangup: { width: 66, height: 66, borderRadius: 33, alignItems: "center", justifyContent: "center", backgroundColor: "#EF4444" },
});
