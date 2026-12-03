import { useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { router } from "expo-router";
import useSWR from "swr";
import { api } from "@/lib/api";
import { useColors } from "@/lib/theme";
import type { FriendUser } from "@/lib/types";
import { useBadges } from "@/hooks/use-badges";
import { Segmented } from "@/components/segmented";
import { TopBar } from "@/components/top-bar";
import { Avatar, Button, EmptyState, Loading } from "@/components/ui";

type Tab = "received" | "suggestions" | "all" | "sent";
const ENDPOINT = { add: ["/api/friends/request", "POST"], cancel: ["/api/friends/request", "DELETE"], accept: ["/api/friends/accept", "POST"], decline: ["/api/friends/decline", "POST"], unfriend: ["/api/friends/remove", "POST"] } as const;
const EMPTY: Record<Tab, [string, string]> = {
  received: ["No friend requests", "When people send you friend requests, they'll show up here."],
  suggestions: ["No suggestions right now", "Check back later for people you may know."],
  all: ["You don't have friends yet", "Find people you know in Suggestions and send them a request."],
  sent: ["No sent requests", "Requests you send will appear here until they're answered."],
};

export default function Friends() {
  const c = useColors();
  const b = useBadges();
  const [tab, setTab] = useState<Tab>(b.friendRequests ? "received" : "suggestions");
  const { data, isLoading, isValidating, mutate } = useSWR<FriendUser[]>(`/api/friends/list?tab=${tab}`);
  const [busy, setBusy] = useState<string | null>(null);

  async function act(u: FriendUser, action: keyof typeof ENDPOINT) {
    setBusy(u.id);
    try {
      const [url, method] = ENDPOINT[action];
      await api(url, method, { userId: u.id });
      mutate((list) => list?.filter((x) => x.id !== u.id), { revalidate: false });
    } catch (e) {
      Alert.alert("Something went wrong", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar title="Friends" />
      <Segmented<Tab> value={tab} onChange={setTab} options={[
        { value: "received", label: "Requests", badge: b.friendRequests },
        { value: "suggestions", label: "Suggestions" },
        { value: "all", label: "Your friends" },
        { value: "sent", label: "Sent" },
      ]} />
      <FlatList
        data={data ?? []}
        keyExtractor={(u) => u.id}
        contentContainerStyle={{ padding: 8, gap: 8, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={!isLoading && isValidating} onRefresh={() => { mutate(); }} tintColor={c.brand} />}
        ListEmptyComponent={isLoading ? <Loading /> : <EmptyState icon="people-outline" title={EMPTY[tab][0]} body={EMPTY[tab][1]} action={tab === "all" ? <Button small variant="soft" title="Find friends" onPress={() => setTab("suggestions")} /> : undefined} />}
        renderItem={({ item: u }) => (
          <Pressable onPress={() => router.push(`/profile/${u.id}`)} style={{ backgroundColor: c.card, borderRadius: 16, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar user={u} size={60} />
            <View style={{ flex: 1, gap: 6 }}>
              <View>
                <Text style={{ color: c.text, fontWeight: "700", fontSize: 16 }} numberOfLines={1}>{u.name}</Text>
                {u.mutualCount > 0 && <Text style={{ color: c.muted, fontSize: 13 }}>{u.mutualCount} mutual friend{u.mutualCount > 1 ? "s" : ""}</Text>}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {tab === "received" && <>
                  <Button small title="Confirm" onPress={() => act(u, "accept")} loading={busy === u.id} style={{ flex: 1 }} />
                  <Button small variant="secondary" title="Delete" onPress={() => act(u, "decline")} style={{ flex: 1 }} />
                </>}
                {tab === "suggestions" && <Button small variant="soft" icon="person-add" title="Add friend" onPress={() => act(u, "add")} loading={busy === u.id} style={{ flex: 1 }} />}
                {tab === "sent" && <Button small variant="secondary" title="Cancel request" onPress={() => act(u, "cancel")} loading={busy === u.id} style={{ flex: 1 }} />}
                {tab === "all" && <Button small variant="secondary" icon="chatbubble" title="Message" onPress={() => api<{ id: string }>("/api/conversations", "POST", { userId: u.id }).then((cv) => router.push(`/messages/${cv.id}`)).catch(() => {})} style={{ flex: 1 }} />}
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
