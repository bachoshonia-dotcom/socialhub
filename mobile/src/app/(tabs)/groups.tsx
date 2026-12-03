import { useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import useSWR from "swr";
import { api, media } from "@/lib/api";
import { BRAND_GRADIENT, useColors } from "@/lib/theme";
import type { Group } from "@/lib/types";
import { Segmented } from "@/components/segmented";
import { TopBar } from "@/components/top-bar";
import { Button, EmptyState, Loading } from "@/components/ui";

type Tab = "mine" | "discover";

export default function Groups() {
  const c = useColors();
  const [tab, setTab] = useState<Tab>("mine");
  const { data, isLoading, isValidating, mutate } = useSWR<Group[]>(`/api/groups?tab=${tab}`);

  async function join(g: Group) {
    try {
      await api(`/api/groups/${g.id}/membership`, "POST", { action: "join" });
      mutate();
    } catch (e) {
      Alert.alert("Couldn't join", (e as Error).message);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar title="Groups" />
      <Segmented<Tab> value={tab} onChange={setTab} options={[{ value: "mine", label: "Your groups" }, { value: "discover", label: "Discover" }]} />
      <FlatList
        data={data ?? []}
        keyExtractor={(g) => g.id}
        contentContainerStyle={{ padding: 8, gap: 10, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={!isLoading && isValidating} onRefresh={() => { mutate(); }} tintColor={c.brand} />}
        ListEmptyComponent={isLoading ? <Loading /> : tab === "mine"
          ? <EmptyState icon="people-circle-outline" title="You haven't joined any groups" body="Groups are where people share interests. Find one you like." action={<Button small variant="soft" title="Discover groups" onPress={() => setTab("discover")} />} />
          : <EmptyState icon="compass-outline" title="Nothing new to discover" body="You're already in every group. Impressive." />}
        renderItem={({ item: g }) => {
          const member = g.membership?.status === "active";
          const pending = g.membership?.status === "pending";
          return (
            <Pressable onPress={() => router.push(`/group/${g.id}`)} style={{ backgroundColor: c.card, borderRadius: 16, overflow: "hidden" }}>
              {g.coverUrl ? <Image alt="" source={media(g.coverUrl)} style={{ height: 110 }} contentFit="cover" transition={150} /> : <LinearGradient colors={BRAND_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 110 }} />}
              <View style={{ padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontWeight: "800", fontSize: 16 }} numberOfLines={1}>{g.name}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Ionicons name={g.privacy === "private" ? "lock-closed" : "earth"} size={12} color={c.muted} />
                    <Text style={{ color: c.muted, fontSize: 13 }}>{g.privacy === "private" ? "Private" : "Public"} · {g.memberCount} member{g.memberCount === 1 ? "" : "s"}</Text>
                  </View>
                </View>
                {!member && <Button small variant={pending ? "secondary" : "soft"} title={pending ? "Requested" : "Join"} disabled={pending} onPress={() => join(g)} />}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
