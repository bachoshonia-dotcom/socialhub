import { useEffect } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import useSWR, { useSWRConfig } from "swr";
import { api, timeAgo } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { subscribe } from "@/lib/realtime";
import { useColors } from "@/lib/theme";
import type { Notification } from "@/lib/types";
import { TopBar } from "@/components/top-bar";
import { Avatar, EmptyState, Loading } from "@/components/ui";

const META: Record<string, { icon: keyof typeof Ionicons.glyphMap; bg: string }> = {
  reaction: { icon: "heart", bg: "#F43F5E" }, comment: { icon: "chatbubble", bg: "#10B981" }, reply: { icon: "chatbubbles", bg: "#10B981" },
  comment_like: { icon: "thumbs-up", bg: "#1877F2" }, friend_request: { icon: "person-add", bg: "#1877F2" }, friend_accept: { icon: "people", bg: "#1877F2" },
  tag: { icon: "pricetag", bg: "#8B5CF6" }, share: { icon: "arrow-redo", bg: "#F59E0B" }, follow: { icon: "person", bg: "#8B5CF6" },
  group_join: { icon: "people-circle", bg: "#1877F2" }, story_like: { icon: "heart-circle", bg: "#EC4899" },
};

function target(n: Notification) {
  if (n.postId) return `/post/${n.postId}`;
  if (n.link?.startsWith("/groups/")) return n.link.replace("/groups/", "/group/");
  if (n.link?.startsWith("/messages")) return "/messages";
  return `/profile/${n.actor.id}`;
}

export default function Notifications() {
  const c = useColors();
  const { me } = useAuth();
  const { mutate: globalMutate } = useSWRConfig();
  const { data, isLoading, isValidating, mutate } = useSWR<Notification[]>("/api/notifications");

  useEffect(() => {
    if (!me) return;
    return subscribe(`private-user-${me.id}`, (e) => { if (e === "notification") mutate(); });
  }, [me, mutate]);

  async function open(n: Notification) {
    if (!n.isRead) {
      mutate((list) => list?.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)), { revalidate: false });
      api("/api/notifications", "PATCH", { ids: [n.id] }).then(() => globalMutate("/api/me/badges")).catch(() => {});
    }
    router.push(target(n) as never);
  }
  async function readAll() {
    mutate((list) => list?.map((x) => ({ ...x, isRead: true })), { revalidate: false });
    await api("/api/notifications", "PATCH", {}).catch(() => {});
    globalMutate("/api/me/badges");
  }
  const unread = data?.some((n) => !n.isRead);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar title="Notifications" right={unread ? <Pressable onPress={readAll} hitSlop={8}><Text style={{ color: c.brand, fontWeight: "700" }}>Mark all read</Text></Pressable> : null} />
      <FlatList
        data={data ?? []}
        keyExtractor={(n) => n.id}
        style={{ backgroundColor: c.card }}
        contentContainerStyle={{ paddingVertical: 4, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={!isLoading && isValidating} onRefresh={() => { mutate(); }} tintColor={c.brand} />}
        ListEmptyComponent={isLoading ? <Loading /> : <EmptyState icon="notifications-outline" title="You're all caught up" body="Likes, comments and friend requests will show up here." />}
        renderItem={({ item: n }) => {
          const m = META[n.type] ?? { icon: "notifications", bg: c.brand };
          return (
            <Pressable onPress={() => open(n)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? c.secondary : n.isRead ? "transparent" : c.brandSoft })}>
              <View>
                <Avatar user={n.actor} size={56} />
                <View style={{ position: "absolute", right: -4, bottom: -4, width: 26, height: 26, borderRadius: 13, backgroundColor: m.bg, borderWidth: 2, borderColor: c.card, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={m.icon} size={13} color="#fff" />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 15, lineHeight: 20 }} numberOfLines={3}><Text style={{ fontWeight: "800" }}>{n.actor.name}</Text> {n.text}</Text>
                <Text style={{ color: n.isRead ? c.muted : c.brand, fontSize: 12, fontWeight: "700", marginTop: 2 }}>{timeAgo(n.createdAt)}</Text>
              </View>
              {!n.isRead && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.brand }} />}
            </Pressable>
          );
        }}
      />
    </View>
  );
}
