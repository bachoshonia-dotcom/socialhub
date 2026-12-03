import { useEffect } from "react";
import { AppState, Platform, useColorScheme } from "react-native";
import { Stack } from "expo-router/stack";
import { router, ThemeProvider, DarkTheme, DefaultTheme } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SWRConfig } from "swr";
import { CrashBoundary } from "@/lib/crash"; // first: catches errors instead of closing the app
import "@/lib/livekit-native"; // registers WebRTC globals for calls before anything else uses them
import "@/lib/alert-web";
import { fetcher } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { CallProvider } from "@/lib/calls";
import { registerForPush, routeForNotification } from "@/lib/push";
import { useColors } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <CrashBoundary>
      <SafeAreaProvider>
        <SWRConfig
          value={{
            fetcher,
            dedupingInterval: 3000,
            // revalidate when the app comes back to the foreground
            initFocus(cb) {
              const sub = AppState.addEventListener("change", (s) => s === "active" && cb());
              return () => sub.remove();
            },
          }}
        >
          <AuthProvider>
            <CallProvider>
              <Navigator />
            </CallProvider>
          </AuthProvider>
        </SWRConfig>
      </SafeAreaProvider>
      </CrashBoundary>
    </GestureHandlerRootView>
  );
}

function Navigator() {
  const { ready, me } = useAuth();
  const scheme = useColorScheme();
  const c = useColors();
  const signedIn = !!me;
  const onboarded = !!me?.onboarded;

  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);

  // push: register once signed in; route taps (also the one that cold-started the app)
  useEffect(() => {
    if (!onboarded) return;
    registerForPush().catch((e) => console.warn("push registration failed", e));
    if (Platform.OS === "web") return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const to = routeForNotification(r?.notification.request.content.data as Record<string, unknown>);
      if (to) router.push(to as never);
    };
    Notifications.getLastNotificationResponseAsync().then((r) => { if (r) { open(r); Notifications.clearLastNotificationResponseAsync().catch(() => {}); } });
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [onboarded]);

  if (!ready) return null;
  const theme = scheme === "dark" ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...theme, colors: { ...theme.colors, primary: c.brand, background: c.bg, card: c.card, text: c.text, border: c.border } }}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerTintColor: c.text, headerStyle: { backgroundColor: c.card }, headerShadowVisible: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="compose" options={{ presentation: "modal", title: "Create post" }} />
          <Stack.Screen name="story/create" options={{ presentation: "fullScreenModal", headerShown: false }} />
          <Stack.Screen name="story/[index]" options={{ presentation: "fullScreenModal", headerShown: false, animation: "fade" }} />
          <Stack.Screen name="post/[id]" options={{ title: "Post" }} />
          <Stack.Screen name="profile/[id]" options={{ title: "" }} />
          <Stack.Screen name="group/[id]" options={{ title: "" }} />
          <Stack.Screen name="messages/index" options={{ title: "Chats" }} />
          <Stack.Screen name="messages/[id]" options={{ title: "" }} />
          <Stack.Screen name="account/delete" options={{ presentation: "modal", title: "Delete account" }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
