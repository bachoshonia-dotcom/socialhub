import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth";
import { subscribe } from "@/lib/realtime";
import { refreshFeeds } from "@/lib/events";
import { useColors } from "@/lib/theme";
import { useBadges } from "@/hooks/use-badges";
import { Feed } from "@/components/feed";
import { StoriesBar } from "@/components/stories-bar";
import { TopBar } from "@/components/top-bar";
import { Avatar, IconButton } from "@/components/ui";

export default function Home() {
  const c = useColors();
  const { me } = useAuth();
  const b = useBadges();
  const [fresh, setFresh] = useState(0);

  // "New posts" pill, like the web feed
  useEffect(() => {
    if (!me) return;
    return subscribe(`private-user-${me.id}`, (event) => { if (event === "feed:new") setFresh((n) => n + 1); });
  }, [me]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar
        brand
        title="socialhub"
        right={
          <View style={{ flexDirection: "row", gap: 8 }}>
            <IconButton name="add" label="Create post" onPress={() => router.push("/compose")} />
            <IconButton name="chatbubble-ellipses" label="Chats" badge={b.unreadMessages} onPress={() => router.push("/messages")} />
          </View>
        }
      />
      <Feed
        query="?type=feed"
        header={
          <View>
            <View style={{ backgroundColor: c.card, borderRadius: 16, padding: 12, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Avatar user={me} size={40} />
              <Pressable onPress={() => router.push("/compose")} style={{ flex: 1, backgroundColor: c.secondary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 }} accessibilityRole="button">
                <Text style={{ color: c.muted, fontSize: 15 }}>What&apos;s on your mind?</Text>
              </Pressable>
              <Pressable onPress={() => router.push({ pathname: "/compose", params: { camera: "1" } })} accessibilityLabel="Take a photo for a post" hitSlop={8}>
                <Ionicons name="camera" size={26} color="#45BD62" />
              </Pressable>
            </View>
            <StoriesBar />
          </View>
        }
      />
      {fresh > 0 && (
        <Pressable
          onPress={() => { setFresh(0); refreshFeeds(); }}
          style={{ position: "absolute", top: 120, alignSelf: "center", backgroundColor: c.brand, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, flexDirection: "row", gap: 6, alignItems: "center", shadowColor: c.brand, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 }}
        >
          <Ionicons name="arrow-up" size={16} color="#fff" />
          <Text style={{ color: "#fff", fontWeight: "700" }}>New posts</Text>
        </Pressable>
      )}
    </View>
  );
}
