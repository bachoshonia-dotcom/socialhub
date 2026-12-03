import { memo, useRef, useState } from "react";
import { ActionSheetIOS, Alert, Animated, Platform, Pressable, Share, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useAnimValue } from "@/lib/anim";
import { api, media, timeAgo, API_URL } from "@/lib/api";
import { useColors } from "@/lib/theme";
import type { Post } from "@/lib/types";
import { Avatar } from "./ui";

export const REACTIONS = [
  { type: "LIKE", emoji: "👍", label: "Like", color: "#1877F2" },
  { type: "LOVE", emoji: "❤️", label: "Love", color: "#F33E58" },
  { type: "HAHA", emoji: "😆", label: "Haha", color: "#F7B125" },
  { type: "WOW", emoji: "😮", label: "Wow", color: "#F7B125" },
  { type: "SAD", emoji: "😢", label: "Sad", color: "#F7B125" },
  { type: "ANGRY", emoji: "😡", label: "Angry", color: "#E9710F" },
] as const;
const PRIVACY_ICON = { public: "earth", friends: "people", only_me: "lock-closed" } as const;

type Props = { post: Post; onChange?: (p: Post) => void; onRemove?: (id: string) => void };

/** Feed post: header, text, photos (double-tap = ❤️ with a heart pop), reactions (long-press = picker), comment, share. */
export const PostCard = memo(function PostCard({ post, onChange, onRemove }: Props) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const [picker, setPicker] = useState(false);
  const heart = useAnimValue(0);
  const bump = useAnimValue(1);
  const lastTap = useRef(0);
  const mine = REACTIONS.find((r) => r.type === post.myReaction);

  async function react(type: string | null) {
    setPicker(false);
    const prev = post;
    const was = post.myReaction;
    const counts = { ...post.reactionCounts };
    if (was) counts[was] = Math.max(0, (counts[was] ?? 1) - 1);
    if (type) counts[type] = (counts[type] ?? 0) + 1;
    onChange?.({ ...post, myReaction: type, reactionCounts: counts, reactionTotal: post.reactionTotal + (type ? (was ? 0 : 1) : -1) });
    if (type) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      bump.setValue(0.6);
      Animated.spring(bump, { toValue: 1, friction: 3, tension: 160, useNativeDriver: true }).start();
    }
    try {
      if (type) await api(`/api/posts/${post.id}/like`, "POST", { reactionType: type });
      else await api(`/api/posts/${post.id}/like`, "DELETE");
    } catch (e) {
      onChange?.(prev);
      Alert.alert("Couldn't react", (e as Error).message);
    }
  }

  function onPhotoPress() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      lastTap.current = 0;
      heart.setValue(0);
      Animated.sequence([
        Animated.spring(heart, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
        Animated.delay(350),
        Animated.timing(heart, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
      if (post.myReaction !== "LOVE") react("LOVE");
    } else {
      lastTap.current = now;
      setTimeout(() => { if (lastTap.current === now) router.push(`/post/${post.id}`); }, 300);
    }
  }

  function menu() {
    const opts = [post.saved ? "Unsave post" : "Save post", "Hide post", "Report post", "Cancel"];
    const run = async (i: number) => {
      try {
        if (i === 0) {
          const r = await api<{ saved: boolean }>(`/api/posts/${post.id}/action`, "POST", { action: "save" });
          onChange?.({ ...post, saved: r.saved });
        } else if (i === 1) {
          await api(`/api/posts/${post.id}/action`, "POST", { action: "hide" });
          onRemove?.(post.id);
        } else if (i === 2) {
          const reasons = ["Spam", "Harassment", "False information", "Nudity", "Violence"];
          Alert.alert("Report post", "Why are you reporting this post?", [
            ...reasons.map((reason) => ({
              text: reason,
              onPress: async () => {
                await api(`/api/posts/${post.id}/action`, "POST", { action: "report", reason }).catch(() => {});
                onRemove?.(post.id);
                Alert.alert("Thanks for letting us know", "Our moderators will review this post.");
              },
            })),
            { text: "Cancel", style: "cancel" },
          ]);
        }
      } catch (e) {
        Alert.alert("Something went wrong", (e as Error).message);
      }
    };
    if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ options: opts, cancelButtonIndex: 3, destructiveButtonIndex: 2 }, run);
    else Alert.alert("Post", undefined, [...opts.slice(0, 3).map((t, i) => ({ text: t, onPress: () => run(i) })), { text: "Cancel", style: "cancel" as const }]);
  }

  const imgs = post.images ?? [];
  const W = width - 24;
  const topReactions = Object.entries(post.reactionCounts ?? {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <View style={{ backgroundColor: c.card, marginHorizontal: 0, marginBottom: 10, paddingTop: 12, borderRadius: 16, overflow: "hidden" }}>
      {/* header */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 10 }}>
        <Pressable onPress={() => router.push(`/profile/${post.author.id}`)}><Avatar user={post.author} size={42} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontWeight: "700", fontSize: 15 }} numberOfLines={1}>
            {post.author.name}
            {post.feeling ? <Text style={{ fontWeight: "400", color: c.muted }}> is feeling {post.feeling}</Text> : null}
            {post.group ? <Text style={{ fontWeight: "400", color: c.muted }}> ▸ {post.group.name}</Text> : null}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ color: c.muted, fontSize: 12 }}>{timeAgo(post.createdAt)}{post.location ? ` · ${post.location}` : ""} ·</Text>
            <Ionicons name={PRIVACY_ICON[post.privacy] ?? "earth"} size={11} color={c.muted} />
          </View>
        </View>
        <Pressable onPress={menu} hitSlop={10} accessibilityLabel="Post options"><Ionicons name="ellipsis-horizontal" size={20} color={c.muted} /></Pressable>
      </View>

      {!!post.content && (
        <Pressable onPress={() => router.push(`/post/${post.id}`)}>
          <Text style={{ color: c.text, fontSize: imgs.length || post.content.length > 120 ? 15 : 20, lineHeight: imgs.length || post.content.length > 120 ? 21 : 27, paddingHorizontal: 14, paddingTop: 10, fontWeight: imgs.length || post.content.length > 120 ? "400" : "500" }}>
            {post.content}
          </Text>
        </Pressable>
      )}

      {/* photos */}
      {imgs.length > 0 && (
        <Pressable onPress={onPhotoPress} style={{ marginTop: 10, paddingHorizontal: 12 }} accessibilityLabel="Photo. Double-tap to love">
          {imgs.length === 1 ? (
            <Image alt="" source={media(imgs[0])} style={{ width: W, height: W * 1.05, borderRadius: 14, backgroundColor: c.secondary }} contentFit="cover" transition={200} />
          ) : (
            <View style={{ flexDirection: "row", gap: 3, borderRadius: 14, overflow: "hidden" }}>
              <Image alt="" source={media(imgs[0])} style={{ width: (W - 3) / 2, height: W * 0.8, backgroundColor: c.secondary }} contentFit="cover" transition={200} />
              <View style={{ gap: 3 }}>
                <Image alt="" source={media(imgs[1])} style={{ width: (W - 3) / 2, height: imgs.length > 2 ? (W * 0.8 - 3) / 2 : W * 0.8, backgroundColor: c.secondary }} contentFit="cover" transition={200} />
                {imgs.length > 2 && (
                  <View>
                    <Image alt="" source={media(imgs[2])} style={{ width: (W - 3) / 2, height: (W * 0.8 - 3) / 2, backgroundColor: c.secondary }} contentFit="cover" transition={200} />
                    {imgs.length > 3 && <View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 28, fontWeight: "800" }}>+{imgs.length - 3}</Text></View>}
                  </View>
                )}
              </View>
            </View>
          )}
          <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", opacity: heart, transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
            <Ionicons name="heart" size={110} color="#F43F5E" style={{ textShadowColor: "rgba(0,0,0,0.3)", textShadowRadius: 12 }} />
          </Animated.View>
        </Pressable>
      )}
      {post.video && (
        <Pressable onPress={() => router.push(`/post/${post.id}`)} style={{ margin: 12, marginBottom: 0, height: 200, borderRadius: 14, backgroundColor: "#000", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="play-circle" size={64} color="#fff" />
        </Pressable>
      )}
      {post.sharedPost && (
        <Pressable onPress={() => router.push(`/post/${post.sharedPost!.id}`)} style={{ margin: 12, marginBottom: 0, borderWidth: 1, borderColor: c.border, borderRadius: 14, padding: 12, gap: 6 }}>
          <Text style={{ color: c.text, fontWeight: "700" }}>{post.sharedPost.author.name}</Text>
          {!!post.sharedPost.content && <Text style={{ color: c.text }} numberOfLines={4}>{post.sharedPost.content}</Text>}
          {post.sharedPost.images?.[0] && <Image alt="" source={media(post.sharedPost.images[0])} style={{ height: 180, borderRadius: 10 }} contentFit="cover" />}
        </Pressable>
      )}

      {/* counts */}
      {(post.reactionTotal > 0 || post.commentCount > 0) && (
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingTop: 10, gap: 6 }}>
          <View style={{ flexDirection: "row" }}>{topReactions.map(([t]) => <Text key={t} style={{ fontSize: 15 }}>{REACTIONS.find((r) => r.type === t)?.emoji}</Text>)}</View>
          {post.reactionTotal > 0 && <Text style={{ color: c.muted, fontSize: 13 }}>{post.reactionTotal}</Text>}
          <View style={{ flex: 1 }} />
          {post.commentCount > 0 && <Text style={{ color: c.muted, fontSize: 13 }}>{post.commentCount} comment{post.commentCount === 1 ? "" : "s"}</Text>}
        </View>
      )}

      {/* reaction picker */}
      {picker && (
        <View style={{ flexDirection: "row", alignSelf: "flex-start", marginLeft: 10, marginTop: 8, backgroundColor: c.card, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 6, gap: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12, elevation: 6, borderWidth: 1, borderColor: c.border }}>
          {REACTIONS.map((r) => (
            <Pressable key={r.type} onPress={() => react(r.type)} accessibilityLabel={r.label} hitSlop={4} style={({ pressed }) => ({ transform: [{ scale: pressed ? 1.35 : 1 }] })}>
              <Text style={{ fontSize: 30 }}>{r.emoji}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {/* actions */}
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: c.border, marginTop: 10, marginHorizontal: 10, paddingVertical: 2 }}>
        <Pressable
          onPress={() => react(post.myReaction ? null : "LIKE")}
          onLongPress={() => { Haptics.selectionAsync().catch(() => {}); setPicker((v) => !v); }}
          delayLongPress={250}
          accessibilityRole="button"
          accessibilityState={{ selected: !!mine }}
          accessibilityLabel={mine ? `${mine.label}d. Tap to remove, hold for reactions` : "Like. Hold for reactions"}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10 }}
        >
          <Animated.View style={{ transform: [{ scale: bump }] }}>
            {mine && mine.type !== "LIKE" ? <Text style={{ fontSize: 18 }}>{mine.emoji}</Text> : <Ionicons name={mine ? "thumbs-up" : "thumbs-up-outline"} size={20} color={mine ? c.brand : c.muted} />}
          </Animated.View>
          <Text style={{ color: mine ? mine.color : c.muted, fontWeight: "600" }}>{mine?.label ?? "Like"}</Text>
        </Pressable>
        <Action icon="chatbubble-outline" label="Comment" onPress={() => router.push(`/post/${post.id}`)} />
        <Action icon="arrow-redo-outline" label="Share" onPress={() => Share.share({ message: `${post.author.name} on SocialHub: ${API_URL}/post/${post.id}` }).catch(() => {})} />
      </View>
    </View>
  );
});

function Action({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={icon} size={20} color={c.muted} />
      <Text style={{ color: c.muted, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
