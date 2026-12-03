import type { ViewStyle } from "react-native";
import { VideoView } from "@livekit/react-native";
import type { VideoTrack } from "livekit-client";

export function CallVideo({ track, mirror, style, zOrder }: { track: VideoTrack; mirror?: boolean; style?: ViewStyle; zOrder?: number }) {
  return <VideoView videoTrack={track} mirror={mirror} objectFit="cover" zOrder={zOrder} style={style} />;
}
