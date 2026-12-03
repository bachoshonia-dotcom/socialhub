import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from "react-native";
import { Link } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useColors } from "@/lib/theme";
import { Button, Input } from "@/components/ui";

export default function Register() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  async function submit() {
    setError(null);
    if (f.password.length < 8) return setError("Password must be at least 8 characters");
    setBusy(true);
    try {
      await register({ ...f, email: f.email.trim() });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, paddingTop: insets.top + 24 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: c.text, fontSize: 30, fontWeight: "900", letterSpacing: -0.5 }}>Create account</Text>
        <Text style={{ color: c.muted, fontSize: 15, marginTop: 6, marginBottom: 24 }}>It&apos;s quick and easy.</Text>
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Input placeholder="First name" value={f.firstName} onChangeText={set("firstName")} autoComplete="given-name" /></View>
            <View style={{ flex: 1 }}><Input placeholder="Last name" value={f.lastName} onChangeText={set("lastName")} autoComplete="family-name" /></View>
          </View>
          <Input icon="mail-outline" placeholder="Email" value={f.email} onChangeText={set("email")} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Input icon="lock-closed-outline" placeholder="New password (8+ characters)" value={f.password} onChangeText={set("password")} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
          {error && <Text style={{ color: c.danger }} accessibilityRole="alert">{error}</Text>}
          <Text style={{ color: c.muted, fontSize: 12, lineHeight: 17 }}>
            By tapping Sign up, you agree to our{" "}
            <Text style={{ color: c.brand }} onPress={() => Linking.openURL(`${API_URL}/terms`)}>Terms</Text> and{" "}
            <Text style={{ color: c.brand }} onPress={() => Linking.openURL(`${API_URL}/privacy`)}>Privacy Policy</Text>.
          </Text>
          <Button title="Sign up" onPress={submit} loading={busy} disabled={!f.firstName || !f.lastName || !f.email || !f.password} />
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 28, gap: 6 }}>
          <Text style={{ color: c.muted }}>Already have an account?</Text>
          <Link href="/login" style={{ color: c.brand, fontWeight: "700" }}>Log in</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
