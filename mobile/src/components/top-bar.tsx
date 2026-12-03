import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/lib/theme";

/** Large-title header used by the tab screens. */
export function TopBar({ title, right, brand }: { title: string; right?: React.ReactNode; brand?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: c.card, flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={{ flex: 1, color: brand ? c.brand : c.text, fontSize: brand ? 30 : 26, fontWeight: "900", letterSpacing: brand ? -1 : -0.5 }}>{title}</Text>
      {right}
    </View>
  );
}
