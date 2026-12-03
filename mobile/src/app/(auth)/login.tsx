import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { BRAND_GRADIENT, useColors } from "@/lib/theme";
import { Button, Input, type TextInputRef } from "@/components/ui";

export default function Login() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pw = useRef<TextInputRef>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, paddingTop: insets.top + 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <LinearGradient colors={BRAND_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 72, height: 72, borderRadius: 22, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#fff", fontSize: 40, fontWeight: "900" }}>S</Text>
          </LinearGradient>
          <Text style={{ color: c.text, fontSize: 30, fontWeight: "900", marginTop: 16, letterSpacing: -0.5 }}>Welcome back</Text>
          <Text style={{ color: c.muted, fontSize: 15, marginTop: 6 }}>Log in to SocialHub</Text>
        </View>
        <View style={{ gap: 12 }}>
          <Input icon="mail-outline" placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => pw.current?.focus()} />
          <Input ref={pw} icon="lock-closed-outline" placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
          {error && <Text style={{ color: c.danger, fontSize: 14 }} accessibilityRole="alert">{error}</Text>}
          <Button title="Log in" onPress={submit} loading={busy} disabled={!email || !password} style={{ marginTop: 4 }} />
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 28, gap: 6 }}>
          <Text style={{ color: c.muted }}>New to SocialHub?</Text>
          <Link href="/register" style={{ color: c.brand, fontWeight: "700" }}>Create account</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
