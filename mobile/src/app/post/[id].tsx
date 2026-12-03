import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useSWR from "swr";
import { api, timeAgo } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useColors } from "@/lib/theme";
import type { Comment, Post } from "@/lib/types";
import { PostCard } from "@/components/post-card";
import { Avatar, EmptyState, Loading } from "@/components/ui";

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { me } = useAuth();
  const { data: post, error, mutate } = useSWR<Post>(`/api/posts/${id}`);
  const { data: comments, mutate: mutateComments } = useSWR<Comment[]>(`/api/posts/${id}/comment`);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);

  if (error) return <EmptyState icon="alert-circle-outline" title="This post isn't available" body="It may have been removed, or you don't have permission to see it." />;
  if (!post) return <Loading />;

  async function send() {
    if (!text.trim()) return;
    setSending(true);
    try {
      await api(`/api/posts/${id}/comment`, "POST", { content: text.trim(), parentId: replyTo?.id ?? null });
      setText("");
      setReplyTo(null);
      await Promise.all([mutateComments(), mutate()]);
    } finally {
      setSending(false);
    }
  }
  async function like(cm: Comment) {
    await api(`/api/comments/${cm.id}/like`, cm.likedByMe ? "DELETE" : "POST").catch(() => {});
    mutateComments();
  }

  const flat = (comments ?? []).flatMap((cm) => [{ cm, depth: 0 }, ...cm.replies.map((r) => ({ cm: r, depth: 1 }))]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <FlatList
        data={flat}
        keyExtractor={({ cm }) => cm.id}
        contentContainerStyle={{ padding: 8 }}
        ListHeaderComponent={<PostCard post={post} onChange={(p) => mutate(p, { revalidate: false })} onRemove={() => router.back()} />}
        ListEmptyComponent={comments ? <Text style={{ color: c.muted, textAlign: "center", padding: 24 }}>No comments yet. Start the conversation.</Text> : <Loading />}
        renderItem={({ item: { cm, depth } }) => (
          <View style={{ flexDirection: "row", gap: 8, paddingVertical: 6, paddingLeft: depth ? 46 : 6 }}>
            <Pressable onPress={() => router.push(`/profile/${cm.author.id}`)}><Avatar user={cm.author} size={depth ? 28 : 36} /></Pressable>
            <View style={{ flex: 1 }}>
              <View style={{ backgroundColor: c.card, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, alignSelf: "flex-start" }}>
                <Text style={{ color: c.text, fontWeight: "700", fontSize: 13 }}>{cm.author.name}</Text>
                <Text style={{ color: c.text, fontSize: 15 }}>{cm.content}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 14, paddingLeft: 12, paddingTop: 4 }}>
                <Text style={{ color: c.muted, fontSize: 12 }}>{timeAgo(cm.createdAt)}</Text>
                <Pressable onPress={() => like(cm)} hitSlop={6}><Text style={{ color: cm.likedByMe ? c.brand : c.muted, fontSize: 12, fontWeight: "700" }}>Like{cm.likeCount ? ` · ${cm.likeCount}` : ""}</Text></Pressable>
                {!depth && <Pressable onPress={() => setReplyTo(cm)} hitSlop={6}><Text style={{ color: c.muted, fontSize: 12, fontWeight: "700" }}>Reply</Text></Pressable>}
              </View>
            </View>
          </View>
        )}
      />
      <View style={{ backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border, paddingHorizontal: 10, paddingTop: 8, paddingBottom: insets.bottom + 8 }}>
        {replyTo && (
          <View style={{ flexDirection: "row", alignItems: "center", paddingBottom: 6, gap: 6 }}>
            <Text style={{ color: c.muted, flex: 1, fontSize: 13 }}>Replying to <Text style={{ fontWeight: "700", color: c.text }}>{replyTo.author.name}</Text></Text>
            <Pressable onPress={() => setReplyTo(null)} hitSlop={8}><Ionicons name="close" size={16} color={c.muted} /></Pressable>
          </View>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Avatar user={me} size={32} />
          <TextInput value={text} onChangeText={setText} placeholder="Write a comment…" placeholderTextColor={c.muted} multiline
            style={{ flex: 1, color: c.text, backgroundColor: c.secondary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, maxHeight: 110, fontSize: 15 }} />
          <Pressable onPress={send} disabled={!text.trim() || sending} accessibilityLabel="Send comment" hitSlop={6}>
            <Ionicons name="send" size={22} color={text.trim() ? c.brand : c.muted} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
