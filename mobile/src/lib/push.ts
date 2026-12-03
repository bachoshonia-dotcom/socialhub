import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { api } from "./api";

// Foreground behaviour: show the banner + add to the list (the in-app bell also updates via realtime).
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
});

let registered: string | null = null;

/**
 * Ask permission, get this device's Expo push token and register it with the backend
 * (POST /api/me/push-token). The backend then sends notifications + messages via Expo Push.
 * Needs a development/production build with an EAS projectId; it is a no-op on simulators and web.
 */
export async function registerForPush(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      // eslint-disable-next-line import/namespace -- re-exported enum the import plugin cannot follow
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: "#1877F2",
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    console.warn("Push disabled: no EAS projectId (run `eas init`, see DEPLOYMENT.md)");
    return null;
  }
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api("/api/me/push-token", "POST", { token, platform: Platform.OS === "ios" ? "ios" : "android" });
  registered = token;
  return token;
}

export async function unregisterPush() {
  if (!registered) return;
  await api("/api/me/push-token", "DELETE", { token: registered });
  registered = null;
}

/** Where a tapped notification should take the user (payload set by src/lib/push.ts on the server). */
export function routeForNotification(data: Record<string, any> | undefined): string | null {
  if (!data) return null;
  // calls: open the chat; the call provider sees the call is still ringing and shows the answer screen
  if ((data.type === "message" || data.type === "call") && data.conversationId) return `/messages/${data.conversationId}`;
  if (data.postId) return `/post/${data.postId}`;
  if (data.notificationType === "friend_request" || data.notificationType === "friend_accept" || data.notificationType === "follow") return data.actorId ? `/profile/${data.actorId}` : "/friends";
  return "/notifications";
}
