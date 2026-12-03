import { Alert, Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";

export type Picked = { uri: string; mimeType?: string | null; fileName?: string | null; width: number; height: number };

/**
 * Take a photo with the camera or pick from the library. Handles permissions (with a
 * "open Settings" prompt when they were denied permanently). Returns [] when cancelled.
 */
export async function pickMedia(source: "camera" | "library", opts: { multiple?: boolean; aspect?: [number, number] } = {}): Promise<Picked[]> {
  const perm = source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(
      source === "camera" ? "Camera access needed" : "Photo access needed",
      `Allow SocialHub to use your ${source === "camera" ? "camera" : "photos"} in Settings.`,
      [{ text: "Not now", style: "cancel" }, { text: "Open Settings", onPress: () => Linking.openSettings() }],
    );
    return [];
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 0.8, // ~60% smaller files, no visible loss; the server/CDN optimizes further
    exif: false,
    allowsEditing: !opts.multiple && !!opts.aspect,
    aspect: opts.aspect,
    allowsMultipleSelection: !!opts.multiple && source === "library",
    selectionLimit: opts.multiple ? 10 : 1,
  };
  const res = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (res.canceled) return [];
  return res.assets.map((a) => ({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, width: a.width, height: a.height }));
}
