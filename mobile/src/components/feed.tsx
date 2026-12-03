import { useCallback, useEffect } from "react";
import { FlatList, RefreshControl, View, type ListRenderItem } from "react-native";
import useSWRInfinite from "swr/infinite";
import { onFeedsStale } from "@/lib/events";
import { useColors } from "@/lib/theme";
import type { Page, Post } from "@/lib/types";
import { PostCard } from "./post-card";
import { EmptyState, Loading, Skeleton } from "./ui";

/** Infinite, pull-to-refresh post list for any /api/posts query (home, profile, group). */
export function Feed({ query, header, empty }: { query: string; header?: React.ReactElement; empty?: React.ReactElement }) {
  const c = useColors();
  const sep = query.includes("?") ? "&" : "?";
  const { data, size, setSize, mutate, isLoading, isValidating } = useSWRInfinite<Page<Post>>((i, prev) =>
    i > 0 && !prev?.nextCursor ? null : `/api/posts${query}${i ? `${sep}cursor=${prev!.nextCursor}` : ""}`,
  );
  useEffect(() => onFeedsStale(() => { mutate(); }), [mutate]);
  // a page can be missing from the cache (e.g. right after login/logout clears it) — skip it, don't crash
  const pages = (data ?? []).filter((p): p is Page<Post> => !!p && Array.isArray(p.items));
  const posts = pages.flatMap((p) => p.items).filter(Boolean);
  const hasMore = !!pages[pages.length - 1]?.nextCursor;

  const update = useCallback((p: Post) => mutate((pages) => pages?.map((pg) => (!pg?.items ? pg : { ...pg, items: pg.items.map((x) => (x?.id === p.id ? p : x)) })), { revalidate: false }), [mutate]);
  const remove = useCallback((id: string) => mutate((pages) => pages?.map((pg) => (!pg?.items ? pg : { ...pg, items: pg.items.filter((x) => x?.id !== id) })), { revalidate: false }), [mutate]);
  const render: ListRenderItem<Post> = useCallback(({ item }) => <PostCard post={item} onChange={update} onRemove={remove} />, [update, remove]);

  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => p.id}
      renderItem={render}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 8, paddingBottom: 24 }}
      ListHeaderComponent={header}
      ListEmptyComponent={isLoading ? <FeedSkeleton /> : empty ?? <EmptyState icon="newspaper-outline" title="No posts yet" body="When people you follow post, you'll see it here." />}
      ListFooterComponent={hasMore && isValidating ? <Loading /> : undefined}
      onEndReachedThreshold={0.6}
      onEndReached={() => hasMore && !isValidating && setSize(size + 1)}
      refreshControl={<RefreshControl refreshing={!isLoading && isValidating && size === 1} onRefresh={() => { mutate(); }} tintColor={c.brand} colors={[c.brand]} />}
      removeClippedSubviews
      windowSize={7}
      initialNumToRender={4}
    />
  );
}

function FeedSkeleton() {
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      {[0, 1].map((i) => (
        <View key={i} style={{ backgroundColor: c.card, borderRadius: 16, padding: 14, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><Skeleton w={42} h={42} r={21} /><View style={{ gap: 6 }}><Skeleton w={140} h={11} /><Skeleton w={80} h={9} /></View></View>
          <Skeleton w="90%" h={11} /><Skeleton w="60%" h={11} />
          <Skeleton w="100%" h={220} r={14} />
        </View>
      ))}
    </View>
  );
}
