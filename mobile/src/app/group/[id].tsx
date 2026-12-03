import { useLayoutEffect } from "react";
import { Alert, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import useSWR from "swr";
import { api, media } from "@/lib/api";
import { BRAND_GRADIENT, useColors } from "@/lib/theme";
import type { Group } from "@/lib/types";
import { Feed } from "@/components/feed";
import { Button, EmptyState, Loading } from "@/components/ui";

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const nav = useNavigation();
  const { data: g, mutate } = useSWR<Group>(`/api/groups/${id}`);
  useLayoutEffect(() => { nav.setOptions({ title: g?.name ?? "" }); }, [nav, g?.name]);
  if (!g) return <Loading />;
  const member = g.membership?.status === "active";
  const pending = g.membership?.status === "pending";
  const canSee = g.privacy === "public" || member;

  async function membership(action: "join" | "leave") {
    try { await api(`/api/groups/${g!.id}/membership`, "POST", { action }); mutate(); } catch (e) { Alert.alert("Something went wrong", (e as Error).message); }
  }

  const header = (
    <View style={{ backgroundColor: c.card, borderRadius: 16, overflow: "hidden", marginBottom: 10 }}>
      {g.coverUrl ? <Image alt="" source={media(g.coverUrl)} style={{ height: 160 }} contentFit="cover" /> : <LinearGradient colors={BRAND_GRADIENT} style={{ height: 160 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />}
      <View style={{ padding: 14, gap: 6 }}>
        <Text style={{ color: c.text, fontSize: 24, fontWeight: "900" }}>{g.name}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name={g.privacy === "private" ? "lock-closed" : "earth"} size={13} color={c.muted} />
          <Text style={{ color: c.muted }}>{g.privacy === "private" ? "Private" : "Public"} group · {g.memberCount} members</Text>
        </View>
        {!!g.description && <Text style={{ color: c.text }}>{g.description}</Text>}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
          {member ? (
            <>
              <Button title="Write post" icon="create" onPress={() => router.push({ pathname: "/compose", params: { groupId: g.id } })} style={{ flex: 1 }} />
              <Button title="Leave" variant="secondary" onPress={() => Alert.alert("Leave group?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Leave", style: "destructive", onPress: () => membership("leave") }])} />
            </>
          ) : (
            <Button title={pending ? "Request sent" : "Join group"} icon="people" disabled={pending} onPress={() => membership("join")} style={{ flex: 1 }} />
          )}
        </View>
      </View>
    </View>
  );
  if (!canSee) return <View style={{ flex: 1, padding: 8 }}>{header}<EmptyState icon="lock-closed-outline" title="This group is private" body="Join the group to see its posts." /></View>;
  return <Feed query={`?groupId=${id}`} header={header} empty={<EmptyState icon="chatbubbles-outline" title="No posts yet" body="Be the first to start a conversation." />} />;
}
