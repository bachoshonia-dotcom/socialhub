import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import useSWR from "swr";
import { useAnimValue } from "@/lib/anim";
import { api, media, timeAgo } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { StoryGroup } from "@/lib/types";
import { Avatar } from "@/components/ui";

const DURATION = 5000;

/**
 * Full-screen story viewer: progress bars, tap right/left = next/previous, hold = pause,
 * swipe left/right = next/previous person, swipe down = close. Marks stories as viewed.
 */
export default function StoryViewer() {
  const { index } = useLocalSearchParams<{ index: string }>();
  const { data, mutate } = useSWR<StoryGroup[]>("/api/stories");
  const { me } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [g, setG] = useState(Number(index) || 0);
  const [s, setS] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState("");
  const progress = useAnimValue(0);
  const dragY = useAnimValue(0);
  const elapsed = useRef(0); // 0..1 of the current story, so pause/resume continues where it stopped
  const group = data?.[g];
  const story = group?.stories[s];
  const mine = group?.user.id === me?.id;

  const close = useCallback(() => { mutate(); router.back(); }, [mutate]);
  const next = useCallback(() => {
    if (!data || !group) return;
    if (s < group.stories.length - 1) setS(s + 1);
    else if (g < data.length - 1) { setG(g + 1); setS(0); }
    else close();
  }, [data, group, s, g, close]);
  const prev = useCallback(() => {
    if (s > 0) setS(s - 1);
    else if (g > 0) { setG(g - 1); setS(0); }
  }, [s, g]);

  const storyId = story?.id;
  const unseen = !!story && !story.viewed && !mine;
  // new story: reset the bar and mark it viewed
  useEffect(() => {
    if (!storyId) return;
    if (unseen) api(`/api/stories/${storyId}`, "POST", { action: "view" }).catch(() => {});
    elapsed.current = 0;
    progress.setValue(0);
  }, [storyId, unseen, progress]);
  // run the bar (from where it was paused); advance when it fills
  useEffect(() => {
    if (!storyId || paused) return;
    const id = progress.addListener(({ value }) => { elapsed.current = value; });
    const anim = Animated.timing(progress, { toValue: 1, duration: DURATION * (1 - elapsed.current), easing: Easing.linear, useNativeDriver: false });
    anim.start(({ finished }) => finished && next());
    return () => { anim.stop(); progress.removeListener(id); };
  }, [storyId, paused, next, progress]);

  const jumpGroup = useCallback((dir: number) => {
    if (!data) return;
    const n = g + dir;
    if (n < 0) return;
    if (n >= data.length) return close();
    setG(n); setS(0);
  }, [data, g, close]);

  // swipe left/right = next/previous person, swipe down = close
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, d) => Math.abs(d.dx) > 12 || d.dy > 12,
    onPanResponderGrant: () => setPaused(true),
    onPanResponderMove: (_, d) => { if (d.dy > 0 && Math.abs(d.dy) > Math.abs(d.dx)) dragY.setValue(d.dy); },
    onPanResponderRelease: (_, d) => {
      setPaused(false);
      if (d.dy > 120 && Math.abs(d.dy) > Math.abs(d.dx)) return close();
      Animated.spring(dragY, { toValue: 0, useNativeDriver: true }).start();
      if (d.dx < -60) jumpGroup(1);
      else if (d.dx > 60) jumpGroup(-1);
    },
  }), [close, jumpGroup, dragY]);

  if (!group || !story) return <View style={{ flex: 1, backgroundColor: "#000" }} />;

  async function like() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    await api(`/api/stories/${story!.id}`, "POST", { action: "like" }).catch(() => {});
    mutate();
  }
  async function sendReply() {
    if (!reply.trim()) return;
    await api(`/api/stories/${story!.id}`, "POST", { action: "reply", message: reply.trim() }).catch(() => {});
    setReply("");
    setPaused(false);
  }

  return (
    <Animated.View {...pan.panHandlers} style={{ flex: 1, backgroundColor: "#000", transform: [{ translateY: dragY }], opacity: dragY.interpolate({ inputRange: [0, height / 2], outputRange: [1, 0.4], extrapolate: "clamp" }) }}>
      <View style={{ flex: 1, marginTop: insets.top, borderRadius: 16, overflow: "hidden", backgroundColor: story.mediaUrl ? "#111" : story.bgColor.startsWith("#") ? story.bgColor : "#1877F2" }}>
        {story.mediaUrl && <Image alt="" source={media(story.mediaUrl)} style={{ position: "absolute", inset: 0 }} contentFit="cover" transition={150} />}
        {story.text && (
          <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
            <Text style={{ color: story.textColor, fontSize: story.mediaUrl ? 22 : 30, fontWeight: "800", textAlign: "center", textShadowColor: "rgba(0,0,0,0.5)", textShadowRadius: 8, ...(story.mediaUrl ? { backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 12, padding: 8, alignSelf: "center" } : {}) }}>{story.text}</Text>
          </View>
        )}
        {/* tap zones */}
        <View style={{ position: "absolute", inset: 0, flexDirection: "row" }}>
          <Pressable style={{ width: width * 0.33 }} onPress={prev} onLongPress={() => setPaused(true)} onPressOut={() => paused && setPaused(false)} accessibilityLabel="Previous story" />
          <Pressable style={{ flex: 1 }} onPress={next} onLongPress={() => setPaused(true)} onPressOut={() => paused && setPaused(false)} accessibilityLabel="Next story" />
        </View>
        {/* header */}
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, padding: 10, gap: 10 }} pointerEvents="box-none">
          <View style={{ flexDirection: "row", gap: 4 }}>
            {group.stories.map((st, i) => (
              <View key={st.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.35)", overflow: "hidden" }}>
                <Animated.View style={{ height: 3, backgroundColor: "#fff", width: i < s ? "100%" : i > s ? "0%" : progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }} pointerEvents="box-none">
            <Pressable onPress={() => { router.back(); router.push(`/profile/${group.user.id}`); }}><Avatar user={group.user} size={36} /></Pressable>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{group.user.name}</Text>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 13 }}>{timeAgo(story.createdAt)}</Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={() => setPaused((p) => !p)} hitSlop={10} accessibilityLabel={paused ? "Play" : "Pause"}><Ionicons name={paused ? "play" : "pause"} size={22} color="#fff" /></Pressable>
            <Pressable onPress={close} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={28} color="#fff" /></Pressable>
          </View>
        </View>
      </View>
      {/* footer */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, paddingBottom: insets.bottom + 10 }}>
        {mine ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="eye-outline" size={20} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "600" }}>{story.viewCount ?? 0} viewer{story.viewCount === 1 ? "" : "s"}</Text>
          </View>
        ) : (
          <>
            <TextInput
              value={reply}
              onChangeText={setReply}
              onFocus={() => setPaused(true)}
              onBlur={() => !reply && setPaused(false)}
              placeholder={`Reply to ${group.user.name.split(" ")[0]}…`}
              placeholderTextColor="rgba(255,255,255,0.7)"
              onSubmitEditing={sendReply}
              returnKeyType="send"
              style={{ flex: 1, color: "#fff", borderWidth: 1, borderColor: "rgba(255,255,255,0.5)", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 }}
            />
            <Pressable onPress={like} hitSlop={8} accessibilityLabel={story.liked ? "Liked" : "Like story"}>
              <Ionicons name={story.liked ? "heart" : "heart-outline"} size={30} color={story.liked ? "#F43F5E" : "#fff"} />
            </Pressable>
          </>
        )}
      </View>
    </Animated.View>
  );
}
