import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSWRConfig } from "swr";
import { api, upload } from "@/lib/api";
import { pickMedia, type Picked } from "@/lib/pick";
import { Button } from "@/components/ui";

const BACKGROUNDS = ["#1877F2", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#111827"];

/** Story creator: camera first (or gallery), optional caption — or a text story on a colour. */
export default function CreateStory() {
  const insets = useSafeAreaInsets();
  const { mutate } = useSWRConfig();
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [text, setText] = useState("");
  const [bg, setBg] = useState(BACKGROUNDS[0]);
  const [busy, setBusy] = useState(false);

  const choose = async (src: "camera" | "library") => {
    const [p] = await pickMedia(src, { aspect: [9, 16] });
    if (p) setPhoto(p);
  };

  async function share() {
    setBusy(true);
    try {
      const mediaUrl = photo ? (await upload([photo]))[0] : null;
      await api("/api/stories", "POST", { mediaUrl, text: text.trim() || null, bgColor: bg, textColor: "#ffffff" });
      await mutate("/api/stories");
      router.back();
    } catch (e) {
      Alert.alert("Couldn't share story", (e as Error).message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "#000" }}>
      <View style={{ flex: 1, margin: 8, marginTop: insets.top + 8, borderRadius: 20, overflow: "hidden", backgroundColor: bg }}>
        {photo ? <Image alt="" source={photo.uri} style={{ position: "absolute", inset: 0 }} contentFit="cover" /> : <LinearGradient colors={[bg, "#00000055"]} style={{ position: "absolute", inset: 0 }} />}
        <View style={{ flexDirection: "row", justifyContent: "space-between", padding: 14 }}>
          <Pressable onPress={() => router.back()} accessibilityLabel="Close" hitSlop={10} style={pill}><Ionicons name="close" size={24} color="#fff" /></Pressable>
          {photo && <Pressable onPress={() => setPhoto(null)} accessibilityLabel="Remove photo" hitSlop={10} style={pill}><Ionicons name="trash-outline" size={22} color="#fff" /></Pressable>}
        </View>
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={photo ? "Add a caption…" : "Start typing"}
            placeholderTextColor="rgba(255,255,255,0.75)"
            multiline
            maxLength={200}
            style={{ color: "#fff", fontSize: photo ? 22 : 30, fontWeight: "800", textAlign: "center", textShadowColor: "rgba(0,0,0,0.4)", textShadowRadius: 8, ...(photo ? { backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 14, padding: 10 } : {}) }}
          />
        </View>
        {!photo && (
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 10, paddingBottom: 16 }}>
            {BACKGROUNDS.map((b) => (
              <Pressable key={b} onPress={() => setBg(b)} accessibilityLabel={`Background ${b}`} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: b, borderWidth: bg === b ? 3 : 2, borderColor: "#fff" }} />
            ))}
          </View>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 10, padding: 12, paddingBottom: insets.bottom + 12 }}>
        <Pressable onPress={() => choose("library")} accessibilityLabel="Gallery" style={round}><Ionicons name="images" size={24} color="#fff" /></Pressable>
        <Pressable onPress={() => choose("camera")} accessibilityLabel="Camera" style={[round, { width: 64, height: 64, borderRadius: 32, borderWidth: 4, borderColor: "#fff", backgroundColor: "transparent" }]}>
          <Ionicons name="camera" size={26} color="#fff" />
        </Pressable>
        <Button title="Share to story" icon="send" onPress={share} loading={busy} disabled={!photo && !text.trim()} style={{ flex: 1, height: 56 }} />
      </View>
    </KeyboardAvoidingView>
  );
}
const pill = { backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 20, padding: 6 } as const;
const round = { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" } as const;
