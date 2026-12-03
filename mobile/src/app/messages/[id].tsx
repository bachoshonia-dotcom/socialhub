import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useSWR, { useSWRConfig } from "swr";
import { api, media, upload } from "@/lib/api";
import { useCalls } from "@/lib/calls";
import { useAuth } from "@/lib/auth";
import { pickMedia } from "@/lib/pick";
import { subscribe } from "@/lib/realtime";
import { useColors } from "@/lib/theme";
import type { Conversation, Message } from "@/lib/types";
import { Avatar, IconButton } from "@/components/ui";
import { VoicePlayer, VoiceRecorder } from "@/components/voice";

type Detail = Conversation & { seenMessageId: string | null }; // participants = the other people

/** Chat thread: realtime messages, typing indicator, "Seen", photos from camera/gallery, optimistic send. */
export default function Thread() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { me } = useAuth();
  const { mutate: globalMutate } = useSWRConfig();
  const { data: conv } = useSWR<Detail>(`/api/conversations/${id}`);
  const { data, mutate } = useSWR<{ items: Message[] }>(`/api/messages?conversationId=${id}`);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState<string | null>(null);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const calls = useCalls();
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastTypingSent = useRef(0);
  const lastMsgFrom = useRef<Record<string, number>>({});
  const messages = data?.items ?? [];
  const other = conv?.participants.find((p) => p.id !== me?.id);

  useLayoutEffect(() => {
    nav.setOptions({
      headerTitle: () => (
        <Pressable onPress={() => other && !conv?.isGroup && router.push(`/profile/${other.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Avatar user={conv?.isGroup ? { name: conv.name, avatarUrl: conv.imageUrl } : other} size={34} />
          <View>
            <Text style={{ color: c.text, fontWeight: "800", fontSize: 16 }} numberOfLines={1}>{conv?.name ?? ""}</Text>
            {typing && <Text style={{ color: c.brand, fontSize: 12 }}>typing…</Text>}
          </View>
        </Pressable>
      ),
      headerRight: () =>
        calls.enabled && conv && !conv.isGroup && other ? (
          <View style={{ flexDirection: "row", gap: 4 }}>
            <IconButton name="call" label="Start a voice call" color={c.brand} onPress={() => calls.startCall(id, false)} />
            <IconButton name="videocam" label="Start a video call" color={c.brand} onPress={() => calls.startCall(id, true)} />
          </View>
        ) : null,
    });
  }, [nav, conv, other, typing, c, calls, id]);

  const markRead = useCallback(() => {
    api(`/api/conversations/${id}/read`, "POST").then(() => globalMutate("/api/me/badges")).catch(() => {});
  }, [id, globalMutate]);
  useEffect(markRead, [markRead]);

  useEffect(() => {
    return subscribe(`private-conversation-${id}`, (event, d) => {
      if (event === "message") {
        const m = d as Message;
        lastMsgFrom.current[m.senderId] = Date.now();
        if (m.senderId !== me?.id) { setTyping(null); markRead(); }
        mutate((cur) => {
          const items = cur?.items ?? [];
          if (items.some((x) => x.id === m.id)) return cur;
          const i = m.clientId ? items.findIndex((x) => x.clientId === m.clientId) : -1; // swap optimistic bubble
          return { items: i >= 0 ? items.map((x, j) => (j === i ? m : x)) : [...items, m] };
        }, { revalidate: false });
      } else if (event === "typing" && d.userId !== me?.id) {
        if (Date.now() - (lastMsgFrom.current[d.userId] ?? 0) < 1500) return; // late typing ping after the message
        setTyping(d.firstName ?? d.name);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(null), 4000);
      } else if (event === "read" && d.userId !== me?.id) {
        setSeenAt(d.at);
      }
    });
  }, [id, me?.id, mutate, markRead]);

  function onChange(v: string) {
    setText(v);
    if (v && Date.now() - lastTypingSent.current > 2500) {
      lastTypingSent.current = Date.now();
      api(`/api/conversations/${id}/typing`, "POST").catch(() => {});
    }
  }

  async function send(content: string, imageUrl: string | null = null, localUri?: string) {
    if (!me) return;
    const clientId = `c${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: Message = { id: clientId, clientId, content, imageUrl: localUri ?? imageUrl, senderId: me.id, isRead: false, createdAt: new Date().toISOString(), sender: me };
    mutate((cur) => ({ items: [...(cur?.items ?? []), optimistic] }), { revalidate: false });
    try {
      let url = imageUrl;
      if (localUri) url = (await upload([{ uri: localUri }]))[0];
      await api("/api/messages", "POST", { conversationId: id, content, imageUrl: url, clientId });
      mutate(); // in case realtime is unavailable
    } catch {
      mutate((cur) => ({ items: (cur?.items ?? []).filter((x) => x.id !== clientId) }), { revalidate: false });
    }
  }
  async function sendVoice(file: { uri: string; mimeType: string; fileName: string }, seconds: number) {
    const [audioUrl] = await upload([file]);
    await api("/api/messages", "POST", { conversationId: id, content: "", audioUrl, audioDuration: seconds });
    mutate();
  }
  async function photo(src: "camera" | "library") {
    const [p] = await pickMedia(src);
    if (p) send("", null, p.uri);
  }

  // "Seen" under my last message once the other person has read it
  const lastMine = [...messages].reverse().find((m) => m.senderId === me?.id);
  const seen = !conv?.isGroup && !!lastMine && (conv?.seenMessageId === lastMine.id || (!!seenAt && new Date(seenAt) >= new Date(lastMine.createdAt)));
  const reversed = [...messages].reverse();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.card }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <FlatList
        inverted
        data={reversed}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 12, gap: 3 }}
        ListHeaderComponent={
          <View>
            {typing && <View style={{ alignSelf: "flex-start", backgroundColor: c.secondary, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, marginTop: 6 }}><Text style={{ color: c.muted, fontSize: 18, letterSpacing: 2 }}>•••</Text></View>}
            {seen && !typing && <Text style={{ alignSelf: "flex-end", color: c.muted, fontSize: 12, marginTop: 2 }}>Seen</Text>}
          </View>
        }
        renderItem={({ item: m, index }) => {
          const mine = m.senderId === me?.id;
          const prevOlder = reversed[index + 1];
          const showName = conv?.isGroup && !mine && prevOlder?.senderId !== m.senderId;
          const pending = m.id === m.clientId;
          return (
            <View style={{ alignItems: mine ? "flex-end" : "flex-start", opacity: pending ? 0.6 : 1 }}>
              {showName && <Text style={{ color: c.muted, fontSize: 12, marginLeft: 12, marginTop: 6 }}>{m.sender.name}</Text>}
              {m.imageUrl && <Image alt="" source={media(m.imageUrl)} style={{ width: 220, height: 220, borderRadius: 18, marginVertical: 2 }} contentFit="cover" />}
              {!!m.audioUrl && <VoicePlayer src={m.audioUrl} duration={m.audioDuration} mine={mine} />}
              {m.call ? (
                <CallLog m={m} meId={me?.id} onCallBack={calls.enabled && !conv?.isGroup ? (video) => calls.startCall(id, video) : undefined} />
              ) : !!m.content && (
                <View style={{ maxWidth: "78%", backgroundColor: mine ? c.brand : c.secondary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 }}>
                  <Text style={{ color: mine ? "#fff" : c.text, fontSize: 16 }}>{m.content}</Text>
                </View>
              )}
            </View>
          );
        }}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingTop: 8, paddingBottom: insets.bottom + 8, borderTopWidth: 1, borderTopColor: c.border }}>
        {!recording && <Pressable onPress={() => photo("camera")} accessibilityLabel="Take photo" hitSlop={6}><Ionicons name="camera" size={25} color={c.brand} /></Pressable>}
        {!recording && <Pressable onPress={() => photo("library")} accessibilityLabel="Send photo" hitSlop={6}><Ionicons name="image" size={24} color={c.brand} /></Pressable>}
        {!text.trim() && <VoiceRecorder onSend={sendVoice} onRecordingChange={setRecording} />}
        {!recording && <>
        <TextInput value={text} onChangeText={onChange} placeholder="Aa" placeholderTextColor={c.muted} multiline
          style={{ flex: 1, color: c.text, backgroundColor: c.secondary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, maxHeight: 120, fontSize: 16 }} />
        {text.trim() ? (
          <Pressable onPress={() => { const t = text.trim(); setText(""); send(t); }} accessibilityLabel="Send" hitSlop={6}><Ionicons name="send" size={24} color={c.brand} /></Pressable>
        ) : (
          <Pressable onPress={() => send("👍")} accessibilityLabel="Send a like" hitSlop={6}><Ionicons name="thumbs-up" size={26} color={c.brand} /></Pressable>
        )}
        </>}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Call log entry ("Missed video call", "Voice call · 3:12") with a call-back button. */
function CallLog({ m, meId, onCallBack }: { m: Message; meId?: string; onCallBack?: (video: boolean) => void }) {
  const c = useColors();
  const call = m.call!;
  const outgoing = call.callerId === meId;
  const missed = (call.status === "missed" || call.status === "declined") && !outgoing;
  const label = outgoing && call.status === "missed" ? `${call.video ? "Video" : "Voice"} call · No answer` : m.content;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.secondary, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9, maxWidth: "88%" }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: missed ? "#EF4444" : c.border }}>
        <Ionicons name={call.video ? "videocam" : "call"} size={17} color={missed ? "#fff" : c.text} />
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text style={{ color: c.text, fontWeight: "700", fontSize: 15 }}>{label}</Text>
        <Text style={{ color: c.muted, fontSize: 12 }}>{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
      </View>
      {onCallBack && (
        <Pressable onPress={() => onCallBack(call.video)} accessibilityRole="button" accessibilityLabel="Call back" style={{ backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ color: c.text, fontWeight: "700" }}>Call back</Text>
        </Pressable>
      )}
    </View>
  );
}
