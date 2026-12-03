import { Component, useEffect, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";

/**
 * Instead of the app closing on an unexpected JavaScript error, show the error on screen
 * (so it can be screenshotted and fixed) with a "Try again" button.
 *   • render errors → <CrashBoundary>
 *   • any other fatal error (event handlers, promises the runtime treats as fatal) → global handler
 * Native (Java/Kotlin) crashes can't be caught here; on Android plugins/with-crash-log.js writes
 * them to <filesDir>/last-crash.txt and the next launch shows that report once.
 */
type Listener = (e: Error) => void;
const listeners = new Set<Listener>();
let lastFatal: Error | null = null;

type ErrorUtilsT = { getGlobalHandler: () => (e: unknown, isFatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, isFatal?: boolean) => void) => void };
const errorUtils = (globalThis as unknown as { ErrorUtils?: ErrorUtilsT }).ErrorUtils;
if (errorUtils && Platform.OS !== "web") {
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((e, isFatal) => {
    const err = e instanceof Error ? e : new Error(String(e));
    if (!isFatal) return previous(e, isFatal);
    console.error("Fatal JS error", err);
    lastFatal = err;
    listeners.forEach((l) => l(err));
    // don't call `previous`: in release builds it closes the app
  });
}

/** The native crash report from the previous run (Android), read once and deleted. */
function takeNativeCrash(): Error | null {
  if (Platform.OS !== "android") return null;
  try {
    const f = new File(Paths.document, "last-crash.txt");
    if (!f.exists) return null;
    const text = f.textSync();
    f.delete();
    const [when, thread, ...stack] = text.split("\n");
    const err = new Error(`${stack[0] ?? "unknown"} (thread ${thread}, ${when})`);
    err.name = "The app closed unexpectedly last time";
    // the top of the trace plus every "Caused by" (the real reason is usually the last one)
    const keep = stack.filter((l, i) => i < 12 || stack.slice(Math.max(0, i - 3), i + 1).some((x) => x.startsWith("Caused by")));
    err.stack = keep.slice(0, 60).join("\n");
    return err;
  } catch {
    return null;
  }
}
const nativeCrash = takeNativeCrash();

function ErrorScreen({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, backgroundColor: "#fff" }}>
      <Text style={{ fontSize: 44, textAlign: "center" }}>😕</Text>
      <Text style={{ fontSize: 22, fontWeight: "800", textAlign: "center", marginTop: 12, color: "#111" }}>Something went wrong</Text>
      <Text style={{ fontSize: 15, textAlign: "center", marginTop: 8, color: "#555" }}>Please take a screenshot of this screen and send it to support.</Text>
      <View style={{ marginTop: 20, padding: 14, borderRadius: 12, backgroundColor: "#F3F4F6" }}>
        <Text selectable style={{ fontSize: 13, color: "#B91C1C", fontWeight: "700" }}>{error.name}: {error.message}</Text>
        {!!error.stack && <Text selectable style={{ fontSize: 11, color: "#374151", marginTop: 8 }}>{error.stack.split("\n").slice(0, 60).join("\n")}</Text>}
        <Text style={{ fontSize: 11, color: "#6B7280", marginTop: 8 }}>
          v{Constants.expoConfig?.version} · {Platform.OS} {String(Platform.Version)}
        </Text>
      </View>
      <Pressable onPress={onRetry} accessibilityRole="button" style={{ marginTop: 20, backgroundColor: "#1877F2", borderRadius: 12, paddingVertical: 14, alignItems: "center" }}>
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16 }}>Try again</Text>
      </Pressable>
    </ScrollView>
  );
}

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error("Render error", error);
  }
  render() {
    if (this.state.error) return <ErrorScreen error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}

/** Wrap the whole app. */
export function CrashBoundary({ children }: { children: ReactNode }) {
  const [fatal, setFatal] = useState<Error | null>(lastFatal ?? nativeCrash);
  useEffect(() => {
    listeners.add(setFatal);
    return () => {
      listeners.delete(setFatal);
    };
  }, []);
  if (fatal)
    return (
      <ErrorScreen
        error={fatal}
        onRetry={() => {
          lastFatal = null;
          setFatal(null);
        }}
      />
    );
  return <Boundary>{children}</Boundary>;
}
