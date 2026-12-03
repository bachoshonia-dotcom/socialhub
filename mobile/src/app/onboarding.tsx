import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { upload } from "@/lib/api";
import { pickMedia, type Picked } from "@/lib/pick";
import { useColors } from "@/lib/theme";
import { Avatar, Button, Input } from "@/components/ui";

/** Finish the profile after sign-up: profile photo (camera or gallery), city, bio. */
export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { me, completeOnboarding, logout } = useAuth();
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(src: "camera" | "library") {
    const [p] = await pickMedia(src, { aspect: [1, 1] });
    if (p) setPhoto(p);
  }
  async function finish() {
    setBusy(true);
    setError(null);
    try {
      const avatarUrl = photo ? (await upload([photo]))[0] : undefined;
      await completeOnboarding({ avatarUrl, city: city.trim() || null, bio: bio.trim() || null });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 32, gap: 16 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: c.text, fontSize: 28, fontWeight: "900" }}>Welcome, {me?.firstName ?? me?.name} 👋</Text>
      <Text style={{ color: c.muted, fontSize: 15 }}>Add a photo so your friends recognise you.</Text>
      <View style={{ alignItems: "center", marginVertical: 12 }}>
        {photo ? <Image alt="" source={photo.uri} style={{ width: 132, height: 132, borderRadius: 66 }} /> : <Avatar user={me} size={132} />}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
          <Button small variant="soft" icon="camera" title="Take photo" onPress={() => choose("camera")} />
          <Button small variant="secondary" icon="images" title="Gallery" onPress={() => choose("library")} />
        </View>
      </View>
      <Input icon="location-outline" placeholder="City (optional)" value={city} onChangeText={setCity} />
      <Input icon="chatbubble-ellipses-outline" placeholder="Short bio (optional)" value={bio} onChangeText={setBio} maxLength={160} />
      {error && <Text style={{ color: c.danger }}>{error}</Text>}
      <Button title="Continue" onPress={finish} loading={busy} />
      <Pressable onPress={logout} style={{ alignItems: "center", padding: 8 }}><Text style={{ color: c.muted }}>Log out</Text></Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" }}>
        <Ionicons name="lock-closed" size={12} color={c.muted} />
        <Text style={{ color: c.muted, fontSize: 12 }}>You can change these any time from your profile.</Text>
      </View>
    </ScrollView>
  );
}
