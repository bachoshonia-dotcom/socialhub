import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { media } from "@/lib/api";
import { useColors } from "@/lib/theme";

const MAX_SECONDS = 300; // same limit as the server (MAX_VOICE_SECONDS)
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// voice notes: mono AAC is plenty and keeps files ~5x smaller than the stereo preset
const VOICE_PRESET = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000, isMeteringEnabled: true };

/** Mic button → recording bar (live timer + level), cancel or send. */
export function VoiceRecorder({
  onSend,
  onRecordingChange,
}: {
  onSend: (file: { uri: string; mimeType: string; fileName: string }, seconds: number) => Promise<void>;
  onRecordingChange?: (recording: boolean) => void;
}) {
  const c = useColors();
  const recorder = useAudioRecorder(VOICE_PRESET);
  const state = useAudioRecorderState(recorder, 150);
  const [phase, setPhase] = useState<"idle" | "recording" | "sending">("idle");
  const busy = useRef(false);
  const limit = useRef<ReturnType<typeof setTimeout>>(undefined);
  const startedAt = useRef(0);
  useEffect(() => () => clearTimeout(limit.current), []);

  useEffect(() => onRecordingChange?.(phase !== "idle"), [phase, onRecordingChange]);

  async function start() {
    if (busy.current) return;
    busy.current = true;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Microphone access", "Allow microphone access in Settings to send voice messages.");
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = Date.now();
      clearTimeout(limit.current);
      limit.current = setTimeout(() => finish(true), MAX_SECONDS * 1000); // hard limit
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setPhase("recording");
    } catch {
      Alert.alert("Couldn't record", "The microphone is busy or unavailable.");
    } finally {
      busy.current = false;
    }
  }

  async function finish(send: boolean) {
    clearTimeout(limit.current);
    if (busy.current) return;
    busy.current = true;
    const seconds = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      const uri = recorder.uri;
      if (!send || !uri) return setPhase("idle");
      setPhase("sending");
      const web = Platform.OS === "web";
      await onSend({ uri, mimeType: web ? "audio/webm" : "audio/mp4", fileName: `voice-${Date.now()}.${web ? "webm" : "m4a"}` }, Math.min(MAX_SECONDS, seconds));
    } catch {
      Alert.alert("Voice message", "Couldn't send the voice message. Try again.");
    } finally {
      busy.current = false;
      setPhase("idle");
    }
  }


  if (phase === "idle")
    return (
      <Pressable onPress={start} accessibilityRole="button" accessibilityLabel="Record a voice message" hitSlop={6}>
        <Ionicons name="mic" size={25} color={c.brand} />
      </Pressable>
    );

  // metering is dBFS (-160…0); map roughly -50…0 to 0…1
  const level = Math.max(0, Math.min(1, ((state.metering ?? -50) + 50) / 50));
  return (
    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable onPress={() => finish(false)} disabled={phase === "sending"} accessibilityRole="button" accessibilityLabel="Delete recording" hitSlop={6}>
        <Ionicons name="trash" size={24} color="#EF4444" />
      </Pressable>
      <View style={{ flex: 1, height: 40, borderRadius: 20, backgroundColor: c.brand, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 8 }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#F87171" }} />
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 2, overflow: "hidden" }}>
          {Array.from({ length: 22 }, (_, i) => (
            <View key={i} style={{ width: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.85)", height: 4 + level * 20 * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + state.durationMillis / 300))) }} />
          ))}
        </View>
        <Text style={{ color: "#fff", fontVariant: ["tabular-nums"], fontWeight: "600" }}>{fmt(state.durationMillis / 1000)}</Text>
      </View>
      <Pressable onPress={() => finish(true)} disabled={phase === "sending"} accessibilityRole="button" accessibilityLabel="Send voice message" hitSlop={6}>
        {phase === "sending" ? <ActivityIndicator color={c.brand} /> : <Ionicons name="send" size={24} color={c.brand} />}
      </Pressable>
    </View>
  );
}

/** Voice message bubble: play/pause, progress bars, remaining time. */
export function VoicePlayer({ src, duration, mine }: { src: string; duration?: number | null; mine: boolean }) {
  const c = useColors();
  const player = useAudioPlayer(media(src));
  const status = useAudioPlayerStatus(player);
  const total = status.duration || duration || 0;
  const progress = total ? status.currentTime / total : 0;

  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      player.seekTo(0).catch(() => {});
    }
  }, [status.didJustFinish, player]);

  async function toggle() {
    if (status.playing) return player.pause();
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    if (total && status.currentTime >= total - 0.2) await player.seekTo(0).catch(() => {});
    player.play();
  }

  const fg = mine ? "#fff" : c.brand;
  const bars = 24;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, width: 230, backgroundColor: mine ? c.brand : c.secondary, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 7 }}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={status.playing ? "Pause" : "Play voice message"}
        style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: mine ? "#fff" : c.brand }}
      >
        {!status.isLoaded && !status.playing ? (
          <ActivityIndicator size="small" color={mine ? c.brand : "#fff"} />
        ) : (
          <Ionicons name={status.playing ? "pause" : "play"} size={18} color={mine ? c.brand : "#fff"} style={{ marginLeft: status.playing ? 0 : 2 }} />
        )}
      </Pressable>
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 2, height: 26 }}>
        {Array.from({ length: bars }, (_, i) => (
          <View
            key={i}
            style={{
              width: 3,
              borderRadius: 2,
              height: 6 + 14 * Math.abs(Math.sin(i * 2.3) * Math.cos(i * 0.7)),
              backgroundColor: i / bars < progress ? fg : mine ? "rgba(255,255,255,0.45)" : c.muted,
              opacity: i / bars < progress ? 1 : 0.7,
            }}
          />
        ))}
      </View>
      <Text style={{ color: mine ? "#fff" : c.text, fontSize: 12, width: 34, textAlign: "right", fontVariant: ["tabular-nums"] }}>
        {fmt(status.playing || status.currentTime > 0 ? Math.max(0, total - status.currentTime) : total)}
      </Text>
    </View>
  );
}
