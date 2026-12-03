import { Pressable, ScrollView, Text } from "react-native";
import { useColors } from "@/lib/theme";

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; badge?: number }[] }) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingVertical: 10 }} style={{ flexGrow: 0, backgroundColor: c.card }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: active }}
            style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: active ? c.brand : c.secondary }}>
            <Text style={{ color: active ? "#fff" : c.text, fontWeight: "700", fontSize: 14 }}>{o.label}{o.badge ? `  ${o.badge}` : ""}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
