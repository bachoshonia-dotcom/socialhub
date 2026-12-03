import type { ExpoConfig } from "expo/config";

/**
 * Dynamic Expo config. Everything deployment-specific comes from env vars so the same code
 * builds for dev, preview and production (see DEPLOYMENT.md → "Mobile app").
 *   EXPO_PUBLIC_API_URL      — your deployed Next.js site, e.g. https://socialhub.vercel.app
 *   EXPO_PUBLIC_PUSHER_KEY   — same as NEXT_PUBLIC_PUSHER_KEY on the web (optional)
 *   EAS_PROJECT_ID           — printed by `eas init` (or paste it into EAS_PROJECT_ID_DEFAULT below)
 */
// Paste the project ID that `npx eas-cli@latest init` prints, so local CLI runs, EAS cloud builds and
// CI all see the same value without extra env vars (it's not a secret).
const EAS_PROJECT_ID_DEFAULT = "2e7e9730-8542-45d7-9738-c1b6718d2264";
const projectId = process.env.EAS_PROJECT_ID || EAS_PROJECT_ID_DEFAULT;

const config: ExpoConfig = {
  name: "SocialHub",
  slug: "socialhub",
  owner: "bacho1s-team", // Expo account that owns the EAS project
  scheme: "socialhub",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: true,
    bundleIdentifier: process.env.IOS_BUNDLE_ID ?? "com.bachoshonia.socialhub",
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription: "SocialHub uses the camera for video calls and for photos in posts and stories.",
      NSMicrophoneUsageDescription: "SocialHub uses the microphone for calls and voice messages.",
      // keep a call's audio going when the app is in the background or the screen locks
      UIBackgroundModes: ["audio", "voip"],
    },
  },
  android: {
    package: process.env.ANDROID_PACKAGE ?? "com.bachoshonia.socialhub",
    adaptiveIcon: {
      backgroundColor: "#1877F2",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    // FCM credentials for push: download google-services.json from Firebase (DEPLOYMENT.md step M4)
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? undefined,
    predictiveBackGestureEnabled: false,
    // calls + voice messages (camera/mic are also requested at runtime, the first time they're used)
    permissions: [
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.MODIFY_AUDIO_SETTINGS",
      "android.permission.BLUETOOTH_CONNECT",
      "android.permission.ACCESS_NETWORK_STATE",
      "android.permission.INTERNET",
    ],
  },
  web: { favicon: "./assets/favicon.png", bundler: "metro", output: "single" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    ["expo-image-picker", {
      photosPermission: "SocialHub needs access to your photos so you can share them in posts and stories.",
      cameraPermission: "SocialHub needs the camera so you can take photos for posts and stories.",
      // must not be `false`: that strips RECORD_AUDIO from the manifest, which calls and voice messages need
      microphonePermission: "SocialHub uses the microphone for calls, voice messages and videos.",
    }],
    ["expo-notifications", { color: "#1877F2", defaultChannel: "default" }],
    ["expo-audio", { microphonePermission: "SocialHub uses the microphone for calls and voice messages." }],
    // voice & video calls (LiveKit / WebRTC)
    ["@livekit/react-native-expo-plugin", { android: { audioType: "communication" } }],
    ["@config-plugins/react-native-webrtc", {
      cameraPermission: "SocialHub uses the camera for video calls.",
      microphonePermission: "SocialHub uses the microphone for calls and voice messages.",
    }],
    "./plugins/with-crash-log",
    ["expo-splash-screen", { image: "./assets/splash-icon.png", backgroundColor: "#1877F2", imageWidth: 160 }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    ...(projectId ? { eas: { projectId } } : {}),
  },
  ...(projectId ? { updates: { url: `https://u.expo.dev/${projectId}` }, runtimeVersion: { policy: "appVersion" as const } } : {}),
};

export default config;
