import { useEffect, useRef } from "react";
import { View, type ViewStyle } from "react-native";
import type { VideoTrack } from "livekit-client";

/** Browser version (Expo web): attach the track to a plain <video> element. */
export function CallVideo({ track, mirror, style }: { track: VideoTrack; mirror?: boolean; style?: ViewStyle; zOrder?: number }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return (
    <View style={[{ overflow: "hidden", backgroundColor: "#000" }, style]}>
      <video ref={ref} autoPlay playsInline muted={false} style={{ width: "100%", height: "100%", objectFit: "cover", transform: mirror ? "scaleX(-1)" : undefined }} />
    </View>
  );
}
