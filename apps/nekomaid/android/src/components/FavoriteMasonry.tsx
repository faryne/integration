import { type ReactNode, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";

import {
  ArtworkMasonry,
  MasonrySkeleton,
} from "@app/components/ArtworkMasonry.tsx";
import { StatusMessage } from "@app/components/StatusMessage.tsx";
import { favoriteArtwork } from "@app/lib/library/favorites.ts";
import type { useFavorites } from "@app/lib/library/useLibrary.ts";

/** 收藏分頁與收藏集共用的作品列表 */
export function FavoriteMasonry({
  favorites,
  empty,
}: {
  favorites: ReturnType<typeof useFavorites>;
  /** 一件都沒有時顯示的說明 */
  empty: ReactNode;
}) {
  const navigate = useNavigate();
  const pages = favorites.data?.pages;
  const items = useMemo(
    () => pages?.flatMap((page) => page.items.map(favoriteArtwork)) ?? [],
    [pages],
  );
  const { fetchNextPage, isFetching } = favorites;
  const loadMore = useCallback(() => {
    if (!isFetching) void fetchNextPage();
  }, [fetchNextPage, isFetching]);

  if (favorites.isPending) return <MasonrySkeleton />;
  if (!pages)
    return (
      <StatusMessage
        actionLabel="重新載入"
        description="手機上的收藏資料沒有讀取成功。"
        onAction={() => void favorites.refetch()}
        title="讀不到收藏"
      />
    );
  if (!items.length && pages[0].hidden)
    return (
      <StatusMessage
        actionLabel="前往設定"
        description={`有 ${pages[0].hidden} 件 R18 作品沒有顯示。要看的話，請在設定打開「顯示 R18 作品」。`}
        onAction={() => navigate("/settings")}
        title="沒有可以顯示的作品"
      />
    );
  if (!items.length) return empty;
  return (
    <ArtworkMasonry
      canLoadMore={favorites.hasNextPage && !favorites.isFetchNextPageError}
      items={items}
      loadingMore={favorites.isFetchingNextPage}
      onLoadMore={loadMore}
    />
  );
}
