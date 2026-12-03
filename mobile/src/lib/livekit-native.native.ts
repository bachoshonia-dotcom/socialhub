import { Platform } from "react-native";
import { AudioSession, registerGlobals } from "@livekit/react-native";

/** WebRTC globals for livekit-client (must run before any call starts). */
registerGlobals();

export const startCallAudio = () => AudioSession.startAudioSession();
export const stopCallAudio = () => AudioSession.stopAudioSession();

/** Loudspeaker on/off (video calls start on the speaker, voice calls on the earpiece). */
export async function setSpeaker(on: boolean) {
  try {
    if (Platform.OS === "ios") await AudioSession.selectAudioOutput(on ? "force_speaker" : "default");
    else await AudioSession.selectAudioOutput(on ? "speaker" : "earpiece");
  } catch {
    // headset / bluetooth connected, or the route isn't available
  }
}
export const speakerToggleSupported = true;
