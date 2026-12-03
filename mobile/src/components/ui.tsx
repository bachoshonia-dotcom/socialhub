import { forwardRef } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type PressableProps, type TextInputProps, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { media } from "@/lib/api";
import { BRAND_GRADIENT, useColors } from "@/lib/theme";
import type { UserLite } from "@/lib/types";

const initials = (name?: string | null) => (name ?? "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function Avatar({ user, size = 40, online }: { user?: Pick<UserLite, "name" | "avatarUrl"> | null; size?: number; online?: boolean }) {
  const c = useColors();
  const src = media(user?.avatarUrl);
  return (
    <View style={{ width: size, height: size }}>
      {src ? (
        <Image alt="" source={src} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.secondary }} contentFit="cover" transition={150} recyclingKey={src} accessibilityLabel={user?.name ?? ""} />
      ) : (
        <LinearGradient colors={BRAND_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: size * 0.36 }}>{initials(user?.name)}</Text>
        </LinearGradient>
      )}
      {online && <View style={{ position: "absolute", right: 0, bottom: 0, width: size * 0.3, height: size * 0.3, borderRadius: size, backgroundColor: c.online, borderWidth: 2, borderColor: c.card }} />}
    </View>
  );
}

type BtnProps = PressableProps & { title: string; variant?: "primary" | "secondary" | "soft" | "danger" | "ghost"; icon?: keyof typeof Ionicons.glyphMap; loading?: boolean; small?: boolean; style?: ViewStyle };
export function Button({ title, variant = "primary", icon, loading, small, style, disabled, ...rest }: BtnProps) {
  const c = useColors();
  const bg = { primary: c.brand, secondary: c.secondary, soft: c.brandSoft, danger: c.danger, ghost: "transparent" }[variant];
  const fg = variant === "primary" || variant === "danger" ? "#fff" : variant === "soft" ? c.brand : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        { backgroundColor: bg, borderRadius: 999, height: small ? 34 : 46, paddingHorizontal: small ? 14 : 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] },
        style,
      ]}
      {...rest}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: "700", fontSize: small ? 13 : 15 }}>{title}</Text>
    </Pressable>
  );
}

export type TextInputRef = React.ComponentRef<typeof TextInput>;
export const Input = forwardRef<TextInputRef, TextInputProps & { icon?: keyof typeof Ionicons.glyphMap }>(function Input({ icon, style, ...props }, ref) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, minHeight: 50 }}>
      {icon && <Ionicons name={icon} size={18} color={c.muted} style={{ marginRight: 8 }} />}
      <TextInput ref={ref} placeholderTextColor={c.muted} style={[{ flex: 1, color: c.text, fontSize: 16, paddingVertical: 12 }, style]} {...props} />
    </View>
  );
});

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.card, borderRadius: 16, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 }, style]}>{children}</View>;
}

export function EmptyState({ icon, title, body, action }: { icon: keyof typeof Ionicons.glyphMap; title: string; body?: string; action?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ alignItems: "center", padding: 32, gap: 8 }}>
      <LinearGradient colors={[c.brandSoft, c.card]} style={{ width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
        <Ionicons name={icon} size={44} color={c.brand} />
      </LinearGradient>
      <Text style={{ color: c.text, fontSize: 19, fontWeight: "800", textAlign: "center" }}>{title}</Text>
      {body && <Text style={{ color: c.muted, fontSize: 14, textAlign: "center", lineHeight: 20, maxWidth: 280 }}>{body}</Text>}
      {action && <View style={{ marginTop: 12 }}>{action}</View>}
    </View>
  );
}

/** Pulsing placeholder block. */
export function Skeleton({ w, h, r = 8, style }: { w: number | `${number}%`; h: number; r?: number; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: c.secondary }, style]} />;
}

export function Loading() {
  const c = useColors();
  return <View style={{ padding: 32 }}><ActivityIndicator color={c.brand} /></View>;
}

export function IconButton({ name, onPress, label, badge, color }: { name: keyof typeof Ionicons.glyphMap; onPress: () => void; label: string; badge?: number; color?: string }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: c.secondary, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      <Ionicons name={name} size={21} color={color ?? c.text} />
      {!!badge && <View style={styles.badge}><Text style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: { position: "absolute", top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: "#E11D48", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
});
