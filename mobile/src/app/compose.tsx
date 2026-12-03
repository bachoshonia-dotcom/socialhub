import { useEffect, useLayoutEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { api, upload } from "@/lib/api";
import { refreshFeeds } from "@/lib/events";
import { useAuth } from "@/lib/auth";
import { pickMedia, type Picked } from "@/lib/pick";
import { useColors } from "@/lib/theme";
import type { Privacy } from "@/lib/types";
import { Avatar, Button } from "@/components/ui";

const PRIVACY: { v: Privacy; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { v: "public", label: "Public", icon: "earth" },
  { v: "friends", label: "Friends", icon: "people" },
  { v: "only_me", label: "Only me", icon: "lock-closed" },
];

/** Create a post: text + photos straight from the camera or the gallery. `?camera=1` opens the camera immediately. */
export default function Compose() {
  const c = useColors();
  const { me } = useAuth();
  const nav = useNavigation();
  const { camera, groupId } = useLocalSearchParams<{ camera?: string; groupId?: string }>();
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [privacy, setPrivacy] = useState<Privacy>("public");
  const [busy, setBusy] = useState(false);

  const add = async (src: "camera" | "library") => {
    const picked = await pickMedia(src, { multiple: true });
    setPhotos((p) => [...p, ...picked].slice(0, 10));
  };
  // "camera" entry point (camera icon on the feed): open the camera right away
  useEffect(() => {
    if (!camera) return;
    let alive = true;
    pickMedia("camera").then((picked) => { if (alive && picked.length) setPhotos(picked); });
    return () => { alive = false; };
  }, [camera]);

  const canPost = (text.trim().length > 0 || photos.length > 0) && !busy;
  async function post() {
    setBusy(true);
    try {
      const mediaUrls = photos.length ? await upload(photos) : [];
      await api("/api/posts", "POST", { content: text.trim(), mediaUrls, privacy, groupId: groupId || null });
      refreshFeeds();
      router.back();
    } catch (e) {
      Alert.alert("Couldn't post", (e as Error).message);
      setBusy(false);
    }
  }

  useLayoutEffect(() => {
    nav.setOptions({ headerRight: () => <Button small title="Post" onPress={post} disabled={!canPost} loading={busy} /> });
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.card }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Avatar user={me} size={44} />
          <View style={{ gap: 6 }}>
            <Text style={{ color: c.text, fontWeight: "700", fontSize: 16 }}>{me?.name}</Text>
            {!groupId && (
              <View style={{ flexDirection: "row", gap: 6 }}>
                {PRIVACY.map((p) => (
                  <Pressable key={p.v} onPress={() => setPrivacy(p.v)} accessibilityRole="radio" accessibilityState={{ checked: privacy === p.v }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: privacy === p.v ? c.brandSoft : c.secondary }}>
                    <Ionicons name={p.icon} size={12} color={privacy === p.v ? c.brand : c.muted} />
                    <Text style={{ fontSize: 12, fontWeight: "600", color: privacy === p.v ? c.brand : c.muted }}>{p.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={`What's on your mind, ${me?.firstName ?? ""}?`}
          placeholderTextColor={c.muted}
          multiline
          autoFocus={!camera}
          style={{ color: c.text, fontSize: photos.length || text.length > 80 ? 17 : 22, minHeight: 120, textAlignVertical: "top" }}
        />
        {photos.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {photos.map((p, i) => (
              <View key={p.uri}>
                <Image alt="" source={p.uri} style={{ width: photos.length === 1 ? 320 : 104, height: photos.length === 1 ? 320 : 104, borderRadius: 12 }} contentFit="cover" />
                <Pressable onPress={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} accessibilityLabel="Remove photo" hitSlop={6}
                  style={{ position: "absolute", top: 6, right: 6, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 14, padding: 4 }}>
                  <Ionicons name="close" size={16} color="#fff" />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <View style={{ flexDirection: "row", gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: c.border }}>
        <Button variant="secondary" icon="camera" title="Camera" onPress={() => add("camera")} style={{ flex: 1 }} />
        <Button variant="secondary" icon="images" title="Gallery" onPress={() => add("library")} style={{ flex: 1 }} />
      </View>
    </KeyboardAvoidingView>
  );
}
