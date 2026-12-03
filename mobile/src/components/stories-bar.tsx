import { FlatList, Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import useSWR from "swr";
import { useAuth } from "@/lib/auth";
import { STORY_RING, useColors } from "@/lib/theme";
import type { StoryGroup } from "@/lib/types";
import { Avatar, Skeleton } from "./ui";

/** Instagram-style rings: gradient = unseen, grey = seen. "Your story" opens the camera-first creator. */
export function StoriesBar() {
  const c = useColors();
  const { me } = useAuth();
  const { data, isLoading } = useSWR<StoryGroup[]>("/api/stories");
  const mineIdx = data?.findIndex((g) => g.user.id === me?.id) ?? -1;
  const others = (data ?? []).map((g, i) => ({ g, i })).filter(({ g }) => g.user.id !== me?.id);

  return (
    <View style={{ backgroundColor: c.card, borderRadius: 16, paddingVertical: 12, marginBottom: 10 }}>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 8, gap: 4 }}
        data={isLoading ? [] : others}
        keyExtractor={({ g }) => g.user.id}
        ListHeaderComponent={
          <View style={{ flexDirection: "row", gap: 4 }}>
            <View>
              <Ring
                label="Your story"
                user={me}
                state={mineIdx >= 0 ? (data![mineIdx].allViewed ? "seen" : "new") : "none"}
                onPress={() => (mineIdx >= 0 ? router.push(`/story/${mineIdx}`) : router.push("/story/create"))}
              />
              <Pressable onPress={() => router.push("/story/create")} accessibilityLabel="Create story" hitSlop={6}
                style={{ position: "absolute", left: 50, top: 48, width: 26, height: 26, borderRadius: 13, backgroundColor: c.brand, borderWidth: 3, borderColor: c.card, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="add" size={16} color="#fff" />
              </Pressable>
            </View>
            {isLoading && Array.from({ length: 5 }).map((_, i) => (
              <View key={i} style={{ width: 80, alignItems: "center", gap: 6 }}><Skeleton w={70} h={70} r={35} /><Skeleton w={48} h={9} r={5} /></View>
            ))}
          </View>
        }
        renderItem={({ item: { g, i } }) => (
          <Ring label={g.user.name.split(" ")[0]} user={g.user} state={g.allViewed ? "seen" : "new"} onPress={() => router.push(`/story/${i}`)} />
        )}
      />
    </View>
  );
}

function Ring({ user, label, state, onPress }: { user: any; label: string; state: "new" | "seen" | "none"; onPress: () => void }) {
  const c = useColors();
  const inner = <View style={{ padding: 3, borderRadius: 40, backgroundColor: c.card }}><Avatar user={user} size={62} /></View>;
  return (
    <Pressable onPress={onPress} accessibilityLabel={`${label}${state === "new" ? ", new story" : ""}`} style={({ pressed }) => ({ width: 80, alignItems: "center", gap: 6, transform: [{ scale: pressed ? 0.93 : 1 }] })}>
      {state === "new" ? (
        <LinearGradient colors={STORY_RING} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ padding: 2.5, borderRadius: 40 }}>{inner}</LinearGradient>
      ) : (
        <View style={{ padding: 2.5, borderRadius: 40, backgroundColor: state === "seen" ? c.border : "transparent", borderWidth: state === "none" ? 2 : 0, borderStyle: "dashed", borderColor: c.border }}>{inner}</View>
      )}
      <Text numberOfLines={1} style={{ color: state === "new" ? c.text : c.muted, fontSize: 12, fontWeight: state === "new" ? "700" : "400", maxWidth: 76 }}>{label}</Text>
    </Pressable>
  );
}
