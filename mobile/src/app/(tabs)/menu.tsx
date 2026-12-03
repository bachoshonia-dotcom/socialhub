import { Alert, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import Constants from "expo-constants";
import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useColors } from "@/lib/theme";
import { useBadges } from "@/hooks/use-badges";
import { TopBar } from "@/components/top-bar";
import { Avatar } from "@/components/ui";

export default function Menu() {
  const c = useColors();
  const { me, logout } = useAuth();
  const b = useBadges();
  const items: { icon: keyof typeof Ionicons.glyphMap; color: string; label: string; onPress: () => void; badge?: number }[] = [
    { icon: "chatbubble-ellipses", color: "#1877F2", label: "Messenger", onPress: () => router.push("/messages"), badge: b.unreadMessages },
    { icon: "people", color: "#0EA5E9", label: "Friends", onPress: () => router.push("/friends") },
    { icon: "people-circle", color: "#8B5CF6", label: "Groups", onPress: () => router.push("/groups") },
    { icon: "camera", color: "#10B981", label: "New story", onPress: () => router.push("/story/create") },
    { icon: "create", color: "#F59E0B", label: "New post", onPress: () => router.push("/compose") },
    { icon: "globe", color: "#EC4899", label: "Open website", onPress: () => Linking.openURL(API_URL) },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar title="Menu" />
      <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }}>
        <Pressable onPress={() => me && router.push(`/profile/${me.id}`)} style={{ backgroundColor: c.card, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar user={me} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: "800", fontSize: 17 }}>{me?.name}</Text>
            <Text style={{ color: c.muted }}>See your profile</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={c.muted} />
        </Pressable>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {items.map((i) => (
            <Pressable key={i.label} onPress={i.onPress} style={({ pressed }) => ({ width: "48.5%", backgroundColor: c.card, borderRadius: 16, padding: 14, gap: 10, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <Ionicons name={i.icon} size={28} color={i.color} />
              <Text style={{ color: c.text, fontWeight: "700", fontSize: 15 }}>{i.label}{i.badge ? ` (${i.badge})` : ""}</Text>
            </Pressable>
          ))}
        </View>
        {me?.isAdmin && (
          <Pressable onPress={() => Linking.openURL(`${API_URL}/admin`)} style={row(c.card)}>
            <Ionicons name="shield-checkmark" size={22} color={c.brand} />
            <Text style={{ color: c.text, fontWeight: "700", flex: 1 }}>Admin panel (web)</Text>
            <Ionicons name="open-outline" size={18} color={c.muted} />
          </Pressable>
        )}
        <Text style={{ color: c.muted, fontWeight: "700", fontSize: 13, marginTop: 8, marginLeft: 4 }}>Privacy & account</Text>
        <Pressable onPress={() => Linking.openURL(`${API_URL}/privacy`)} style={row(c.card)}>
          <Ionicons name="document-text-outline" size={22} color={c.text} />
          <Text style={{ color: c.text, fontWeight: "700", flex: 1 }}>Privacy policy</Text>
          <Ionicons name="open-outline" size={18} color={c.muted} />
        </Pressable>
        <Pressable onPress={() => Linking.openURL(`${API_URL}/terms`)} style={row(c.card)}>
          <Ionicons name="reader-outline" size={22} color={c.text} />
          <Text style={{ color: c.text, fontWeight: "700", flex: 1 }}>Terms of service</Text>
          <Ionicons name="open-outline" size={18} color={c.muted} />
        </Pressable>
        <Pressable onPress={() => Alert.alert("Log out?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Log out", style: "destructive", onPress: logout }])} style={row(c.card)}>
          <Ionicons name="log-out-outline" size={22} color={c.text} />
          <Text style={{ color: c.text, fontWeight: "700", flex: 1 }}>Log out</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/account/delete")} style={row(c.card)} accessibilityRole="button">
          <Ionicons name="trash-outline" size={22} color={c.danger} />
          <Text style={{ color: c.danger, fontWeight: "700", flex: 1 }}>Delete account</Text>
        </Pressable>
        <Text style={{ color: c.muted, textAlign: "center", fontSize: 12, marginTop: 8 }}>SocialHub v{Constants.expoConfig?.version ?? "1.0.0"}</Text>
      </ScrollView>
    </View>
  );
}
const row = (bg: string) => ({ backgroundColor: bg, borderRadius: 16, padding: 14, flexDirection: "row" as const, alignItems: "center" as const, gap: 12 });
