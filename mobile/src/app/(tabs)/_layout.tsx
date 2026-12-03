import { Platform, type ColorValue } from "react-native";
import { Tabs } from "expo-router/js-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useBadges } from "@/hooks/use-badges";
import { useColors } from "@/lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;
function icon(name: string) {
  return function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Ionicons name={(focused ? name : `${name}-outline`) as IconName} color={color as string} size={size} />;
  };
}

/** Bottom tabs: Home · Friends · Groups · Notifications · Menu */
export default function TabsLayout() {
  const c = useColors();
  const b = useBadges();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, ...(Platform.OS === "ios" ? {} : { height: 62, paddingBottom: 8 }) },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600" }, tabBarAllowFontScaling: false,
        tabBarBadgeStyle: { backgroundColor: "#E11D48", fontSize: 10, fontWeight: "800" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon("home") }} />
      <Tabs.Screen name="friends" options={{ title: "Friends", tabBarIcon: icon("people"), tabBarBadge: b.friendRequests || undefined }} />
      <Tabs.Screen name="groups" options={{ title: "Groups", tabBarIcon: icon("people-circle") }} />
      <Tabs.Screen name="notifications" options={{ title: "Notifications", tabBarIcon: icon("notifications"), tabBarBadge: b.notifications ? (b.notifications > 9 ? "9+" : b.notifications) : undefined }} />
      <Tabs.Screen name="menu" options={{ title: "Menu", tabBarIcon: icon("menu") }} />
    </Tabs>
  );
}
