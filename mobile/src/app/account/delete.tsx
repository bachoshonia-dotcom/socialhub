import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { API_URL, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useColors } from "@/lib/theme";
import { Button, Input } from "@/components/ui";

/** Menu → Delete account. Required by the App Store (5.1.1(v)) and Google Play for apps with sign-up. */
export default function DeleteAccount() {
  const c = useColors();
  const { me, deleteAccount } = useAuth();
  const hasPassword = me?.hasPassword ?? true;
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = hasPassword ? value.length > 0 : value === "DELETE";

  async function submit() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(hasPassword ? { password: value } : { confirm: value });
      // the auth guard in _layout swaps to the sign-in screens once `me` is cleared
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't delete your account. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", gap: 12, backgroundColor: c.danger + "1A", borderRadius: 14, padding: 14 }}>
          <Ionicons name="warning" size={22} color={c.danger} />
          <Text style={{ color: c.danger, flex: 1, lineHeight: 20 }}>
            This permanently deletes your profile, posts, photos, stories, comments, messages and friends. It can&apos;t be undone.
          </Text>
        </View>
        <Text style={{ color: c.text, fontWeight: "700" }}>{hasPassword ? "Enter your password to confirm" : "Type DELETE to confirm"}</Text>
        <Input
          icon={hasPassword ? "lock-closed-outline" : "trash-outline"}
          value={value}
          onChangeText={setValue}
          secureTextEntry={hasPassword}
          autoCapitalize={hasPassword ? "none" : "characters"}
          autoComplete={hasPassword ? "current-password" : "off"}
          placeholder={hasPassword ? "Password" : "DELETE"}
          onSubmitEditing={submit}
          autoFocus
        />
        {error && <Text style={{ color: c.danger }} accessibilityRole="alert">{error}</Text>}
        <Button title="Delete my account" variant="danger" icon="trash" onPress={submit} loading={busy} disabled={!ready} />
        <Button title="Cancel" variant="secondary" onPress={() => router.back()} disabled={busy} />
        <Text onPress={() => Linking.openURL(`${API_URL}/privacy#deletion`)} style={{ color: c.muted, textAlign: "center", textDecorationLine: "underline" }}>
          What gets deleted?
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
