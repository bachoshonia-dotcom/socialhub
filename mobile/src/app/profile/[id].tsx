import { useLayoutEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import useSWR from "swr";
import { api, media, upload } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { pickMedia } from "@/lib/pick";
import { BRAND_GRADIENT, useColors } from "@/lib/theme";
import type { Profile, Relationship } from "@/lib/types";
import { Feed } from "@/components/feed";
import { Avatar, Button, EmptyState, IconButton, Loading } from "@/components/ui";

const FRIEND_BTN: Record<Exclude<Relationship, "SELF">, { title: string; icon: any; variant: "primary" | "secondary" | "soft"; action: string; url: string; method: string }> = {
  NONE: { title: "Add friend", icon: "person-add", variant: "primary", action: "add", url: "/api/friends/request", method: "POST" },
  REQUEST_SENT: { title: "Cancel request", icon: "close", variant: "secondary", action: "cancel", url: "/api/friends/request", method: "DELETE" },
  REQUEST_RECEIVED: { title: "Confirm", icon: "checkmark", variant: "primary", action: "accept", url: "/api/friends/accept", method: "POST" },
  FRIENDS: { title: "Friends", icon: "people", variant: "secondary", action: "unfriend", url: "/api/friends/remove", method: "POST" },
};

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const nav = useNavigation();
  const { me, refresh } = useAuth();
  const { data: p, error, mutate } = useSWR<Profile>(`/api/users/${id}`);
  const [busy, setBusy] = useState(false);
  const isMe = me?.id === id;

  useLayoutEffect(() => { nav.setOptions({ title: p?.name ?? "" }); }, [nav, p?.name]);

  if (error) return <EmptyState icon="person-remove-outline" title="This profile isn't available" body={(error as Error).message} />;
  if (!p) return <Loading />;

  async function friend() {
    const f = FRIEND_BTN[p!.friendship as Exclude<Relationship, "SELF">];
    const run = async () => {
      setBusy(true);
      try { await api(f.url, f.method, { userId: p!.id }); await mutate(); } catch (e) { Alert.alert("Something went wrong", (e as Error).message); } finally { setBusy(false); }
    };
    if (f.action === "unfriend") Alert.alert(`Unfriend ${p!.firstName}?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Unfriend", style: "destructive", onPress: run }]);
    else run();
  }
  /** Block / unblock (App Store Guideline 1.2: users must be able to block abusive users). */
  function moreActions() {
    const run = async (method: "POST" | "DELETE", done: string) => {
      try {
        await api("/api/friends/block", method, { userId: p!.id });
        await mutate();
        Alert.alert(done);
      } catch (e) {
        Alert.alert("Something went wrong", (e as Error).message);
      }
    };
    if (p!.blocked) {
      Alert.alert(`Unblock ${p!.firstName}?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Unblock", onPress: () => run("DELETE", "Unblocked") }]);
    } else {
      Alert.alert(`Block ${p!.firstName}?`, "They won't be able to see your profile, message you or add you as a friend. They won't be notified.", [
        { text: "Cancel", style: "cancel" },
        { text: "Block", style: "destructive", onPress: () => run("POST", "Blocked") },
      ]);
    }
  }
  async function message() {
    const cv = await api<{ id: string }>("/api/conversations", "POST", { userId: p!.id });
    router.push(`/messages/${cv.id}`);
  }
  async function changePhoto(kind: "avatarUrl" | "coverUrl") {
    Alert.alert(kind === "avatarUrl" ? "Profile photo" : "Cover photo", undefined, [
      { text: "Take photo", onPress: () => go("camera") },
      { text: "Choose from gallery", onPress: () => go("library") },
      { text: "Cancel", style: "cancel" },
    ]);
    async function go(src: "camera" | "library") {
      const [img] = await pickMedia(src, { aspect: kind === "avatarUrl" ? [1, 1] : [16, 9] });
      if (!img) return;
      try {
        const [url] = await upload([img]);
        await api("/api/me", "PATCH", { [kind]: url });
        await Promise.all([mutate(), refresh()]);
      } catch (e) {
        Alert.alert("Upload failed", (e as Error).message);
      }
    }
  }

  const header = (
    <View style={{ backgroundColor: c.card, borderRadius: 16, overflow: "hidden", marginBottom: 10 }}>
      {p.coverUrl ? <Image alt="" source={media(p.coverUrl)} style={{ height: 190 }} contentFit="cover" transition={200} /> : <LinearGradient colors={BRAND_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 190 }} />}
      {isMe && <Button small variant="secondary" icon="camera" title="Edit cover" onPress={() => changePhoto("coverUrl")} style={{ position: "absolute", top: 12, right: 12 }} />}
      <View style={{ alignItems: "center", marginTop: -64 }}>
        <View style={{ borderWidth: 5, borderColor: c.card, borderRadius: 80 }}><Avatar user={p} size={128} /></View>
        {isMe && (
          <View style={{ position: "absolute", bottom: 4, left: "50%", marginLeft: 36 }}>
            <Button small variant="secondary" icon="camera" title="" onPress={() => changePhoto("avatarUrl")} style={{ width: 38, height: 38, paddingHorizontal: 0 }} />
          </View>
        )}
      </View>
      <View style={{ alignItems: "center", padding: 14, gap: 4 }}>
        <Text style={{ color: c.text, fontSize: 26, fontWeight: "900", textAlign: "center" }}>{p.name}</Text>
        <Text style={{ color: c.muted, fontWeight: "600" }}>{p.friendCount} friend{p.friendCount === 1 ? "" : "s"}{p.mutualCount ? ` · ${p.mutualCount} mutual` : ""}</Text>
        {!!p.bio && <Text style={{ color: c.text, textAlign: "center", marginTop: 6 }}>{p.bio}</Text>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 8 }}>
          {p.job && <Meta icon="briefcase-outline" text={p.job} />}
          {p.city && <Meta icon="home-outline" text={`Lives in ${p.city}`} />}
          {p.education && <Meta icon="school-outline" text={p.education} />}
        </View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12, alignSelf: "stretch" }}>
          {isMe ? (
            <>
              <Button title="Add to story" icon="add-circle" onPress={() => router.push("/story/create")} style={{ flex: 1 }} />
              <Button title="Post" variant="secondary" icon="create" onPress={() => router.push("/compose")} style={{ flex: 1 }} />
            </>
          ) : (
            <>
              {p.blocked ? (
                <Button title="Unblock" variant="secondary" icon="lock-open" onPress={moreActions} style={{ flex: 1 }} />
              ) : (
                <>
                  <Button {...FRIEND_BTN[p.friendship as Exclude<Relationship, "SELF">]} loading={busy} onPress={friend} style={{ flex: 1 }} />
                  <Button title="Message" variant="secondary" icon="chatbubble" onPress={message} style={{ flex: 1 }} />
                </>
              )}
              <View style={{ backgroundColor: c.secondary, borderRadius: 12, justifyContent: "center" }}>
                <IconButton name="ellipsis-horizontal" label="More options" onPress={moreActions} />
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  );

  return <Feed query={`?userId=${id}`} header={header} empty={<EmptyState icon="newspaper-outline" title="No posts yet" body={isMe ? "Share your first post with your friends." : `${p.firstName} hasn't posted anything you can see.`} />} />;
}

function Meta({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const c = useColors();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><Ionicons name={icon} size={15} color={c.muted} /><Text style={{ color: c.muted, fontSize: 13 }}>{text}</Text></View>;
}
