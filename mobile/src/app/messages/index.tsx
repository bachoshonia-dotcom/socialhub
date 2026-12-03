import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { router } from "expo-router";
import useSWR from "swr";
import { timeAgo } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { subscribe } from "@/lib/realtime";
import { useColors } from "@/lib/theme";
import type { Conversation } from "@/lib/types";
import { Avatar, EmptyState, Input, Loading } from "@/components/ui";

const ONLINE_MS = 2 * 60_000;

export default function Chats() {
  const c = useColors();
  const { me } = useAuth();
  const [q, setQ] = useState("");
  const [now, setNow] = useState(() => Date.now()); // for the green "online" dots
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const { data, isLoading, isValidating, mutate } = useSWR<Conversation[]>(`/api/conversations${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);

  useEffect(() => {
    if (!me) return;
    return subscribe(`private-user-${me.id}`, (e) => { if (e === "message" || e === "read" || e === "presence") mutate(); });
  }, [me, mutate]);

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(cv) => cv.id}
      style={{ backgroundColor: c.card }}
      contentContainerStyle={{ flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={!isLoading && isValidating} onRefresh={() => { mutate(); }} tintColor={c.brand} />}
      ListHeaderComponent={<View style={{ padding: 12 }}><Input icon="search" placeholder="Search Messenger" value={q} onChangeText={setQ} /></View>}
      ListEmptyComponent={isLoading ? <Loading /> : <EmptyState icon="chatbubbles-outline" title="No messages yet" body="Message a friend from their profile to start chatting." />}
      renderItem={({ item: cv }) => {
        const other = cv.participants.find((p) => p.id !== me?.id) ?? cv.participants[0];
        const online = !cv.isGroup && !!other?.lastActiveAt && now - new Date(other.lastActiveAt).getTime() < ONLINE_MS;
        const last = cv.lastMessage;
        const preview = last ? `${last.senderId === me?.id ? "You: " : ""}${last.content || (last.audioUrl ? "🎤 Voice message" : "📷 Photo")}` : "Say hi 👋";
        return (
          <Pressable onPress={() => router.push(`/messages/${cv.id}`)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: pressed ? c.secondary : "transparent" })}>
            <Avatar user={cv.isGroup ? { name: cv.name, avatarUrl: cv.imageUrl } : other} size={56} online={online} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: cv.unread ? "800" : "600" }} numberOfLines={1}>{cv.name}</Text>
              <Text style={{ color: cv.unread ? c.text : c.muted, fontWeight: cv.unread ? "700" : "400" }} numberOfLines={1}>{preview}{last ? ` · ${timeAgo(last.createdAt)}` : ""}</Text>
            </View>
            {cv.unread && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.brand }} />}
          </Pressable>
        );
      }}
    />
  );
}
