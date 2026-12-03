import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert, AppState, Modal, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "./api";
import { useAuth } from "./auth";
import { subscribe } from "./realtime";
import type { CallInfo, CallJoin } from "./types";
import { Avatar } from "@/components/ui";
import { CallScreen, type RemoteCallEvent } from "@/components/call-screen";

type Active = { call: CallInfo; join: CallJoin; outgoing: boolean; startedVideo: boolean };
type CallEvent =
  | { type: "incoming"; call: CallInfo }
  | { type: "outgoing"; callId: string }
  | { type: "accepted"; callId: string; by: string }
  | { type: "ended"; callId: string; status: string };

type CallsState = {
  /** false when the server has no LiveKit configured — call buttons are hidden */
  enabled: boolean;
  startCall: (conversationId: string, video: boolean) => Promise<void>;
};
const Ctx = createContext<CallsState>({ enabled: false, startCall: async () => {} });
export const useCalls = () => useContext(Ctx);

/**
 * Voice/video calls for the whole app: listens for call events on my realtime channel, shows the
 * incoming-call screen (also when the app was opened from an "incoming call" push), and runs the call.
 */
export function CallProvider({ children }: { children: React.ReactNode }) {
  const { me } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [incoming, setIncoming] = useState<CallInfo | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const [remoteEvent, setRemoteEvent] = useState<RemoteCallEvent | null>(null);
  // latest values for the realtime/AppState callbacks (refs are updated after render, not during it)
  const activeRef = useRef(active);
  const incomingRef = useRef(incoming);
  useEffect(() => {
    activeRef.current = active;
    incomingRef.current = incoming;
  }, [active, incoming]);

  // is calling available + is someone ringing me right now? (app start, back to foreground, push tap)
  const refresh = useCallback(() => {
    api<{ enabled: boolean; incoming: CallInfo[] }>("/api/calls")
      .then((r) => {
        setEnabled(r.enabled);
        if (r.incoming[0] && !activeRef.current) setIncoming((cur) => cur ?? r.incoming[0]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!me) return;
    refresh();
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    const unsub = subscribe(`private-user-${me.id}`, (event, data) => {
      if (event !== "call") return;
      const ev = data as CallEvent;
      if (ev.type === "incoming") {
        if (activeRef.current) return; // already on a call
        setIncoming(ev.call);
      } else if (ev.type === "accepted" || ev.type === "ended") {
        if (incomingRef.current?.id === ev.callId) setIncoming(null); // answered elsewhere / caller hung up
        if (activeRef.current?.call.id === ev.callId)
          setRemoteEvent({ callId: ev.callId, type: ev.type, status: ev.type === "ended" ? ev.status : undefined, at: Date.now() });
      }
    });
    return () => {
      sub.remove();
      unsub();
    };
  }, [me, refresh]);

  const startCall = useCallback(async (conversationId: string, video: boolean) => {
    if (activeRef.current) return;
    try {
      const r = await api<{ call: CallInfo; join: CallJoin }>("/api/calls", "POST", { conversationId, video });
      setActive({ call: r.call, join: r.join, outgoing: r.call.status === "ringing", startedVideo: video });
    } catch (e) {
      Alert.alert("Call", (e as Error).message);
    }
  }, []);

  async function accept(call: CallInfo, video: boolean) {
    setIncoming(null);
    try {
      const r = await api<{ call: CallInfo; join: CallJoin }>(`/api/calls/${call.id}/accept`, "POST");
      setActive({ call: r.call, join: r.join, outgoing: false, startedVideo: video });
    } catch (e) {
      Alert.alert("Call", (e as Error).message);
    }
  }
  function decline(call: CallInfo) {
    setIncoming(null);
    api(`/api/calls/${call.id}/decline`, "POST").catch(() => {});
  }

  const value = useMemo(() => ({ enabled, startCall }), [enabled, startCall]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal visible={!!incoming && !active} animationType="slide" onRequestClose={() => { if (incoming) decline(incoming); }}>
        {incoming && <IncomingCall call={incoming} onAccept={(v) => accept(incoming, v)} onDecline={() => decline(incoming)} onTimeout={() => setIncoming(null)} />}
      </Modal>
      <Modal visible={!!active} animationType="fade" onRequestClose={() => {}} statusBarTranslucent>
        {active && (
          <CallScreen
            key={active.call.id}
            {...active}
            remoteEvent={remoteEvent}
            onClosed={() => {
              setActive(null);
              setRemoteEvent(null);
            }}
          />
        )}
      </Modal>
    </Ctx.Provider>
  );
}

function IncomingCall({ call, onAccept, onDecline, onTimeout }: { call: CallInfo; onAccept: (video: boolean) => void; onDecline: () => void; onTimeout: () => void }) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    Vibration.vibrate([0, 800, 1200], true); // ring
    const left = new Date(call.createdAt).getTime() + call.ringTimeoutMs - Date.now();
    const t = setTimeout(onTimeout, Math.max(0, left) + 2000);
    return () => {
      Vibration.cancel();
      clearTimeout(t);
    };
  }, [call, onTimeout]);

  return (
    <View style={[s.root, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 50 }]} accessibilityLabel={`Incoming call from ${call.caller.name}`}>
      <View style={{ alignItems: "center" }}>
        <Avatar user={call.caller} size={130} />
        <Text style={s.name}>{call.caller.name}</Text>
        <Text style={s.sub}>{call.video ? "Incoming video call…" : "Incoming voice call…"}</Text>
      </View>
      <View style={s.row}>
        <Round color="#EF4444" icon="call" rotate label="Decline" onPress={onDecline} />
        {call.video && <Round color="rgba(255,255,255,0.2)" icon="call" label="Voice only" onPress={() => onAccept(false)} />}
        <Round color="#22C55E" icon={call.video ? "videocam" : "call"} label="Answer" onPress={() => onAccept(call.video)} />
      </View>
    </View>
  );
}

function Round({ color, icon, label, onPress, rotate }: { color: string; icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; rotate?: boolean }) {
  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({ width: 72, height: 72, borderRadius: 36, backgroundColor: color, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}
      >
        <Ionicons name={icon} size={32} color="#fff" style={rotate ? { transform: [{ rotate: "135deg" }] } : undefined} />
      </Pressable>
      <Text style={{ color: "#fff", fontSize: 13 }}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#111827", justifyContent: "space-between" },
  name: { color: "#fff", fontSize: 28, fontWeight: "800", marginTop: 20 },
  sub: { color: "rgba(255,255,255,0.75)", fontSize: 16, marginTop: 6 },
  row: { flexDirection: "row", justifyContent: "space-evenly", alignItems: "flex-end" },
});
