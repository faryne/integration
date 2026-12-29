import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import {
  collectionIdsOf,
  listCollections,
} from "@app/lib/library/collections.ts";
import { database } from "@app/lib/library/database.ts";
import {
  artworkIdOf,
  favoriteKeys,
  listFavorites,
} from "@app/lib/library/favorites.ts";
import { artworkKey } from "@app/lib/photo.ts";
import { queryClient } from "@app/lib/queryClient.ts";
import { useSettings } from "@app/lib/settings.ts";
import { showSnack } from "@app/lib/snack.ts";

const pageSize = 60;

/** 資料改過後，重讀畫面上的收藏 */
export const reloadLibrary = () =>
  queryClient.invalidateQueries({ queryKey: ["library"] });

/** 執行寫入，成功後重讀畫面上的收藏；回傳有沒有成功 */
export async function changeLibrary(write: Promise<unknown>) {
  try {
    await write;
  } catch {
    showSnack("沒有存成功，請再試一次");
    return false;
  }
  await reloadLibrary();
  return true;
}

export function useCollections() {
  const { showR18 } = useSettings();
  return useQuery({
    queryKey: ["library", "collections", showR18],
    queryFn: () => listCollections(database, showR18),
  });
}

/** 全部收藏，或其中一個收藏集 */
export function useFavorites(collectionId?: string) {
  const { showR18 } = useSettings();
  return useInfiniteQuery({
    queryKey: ["library", "favorites", collectionId ?? null, showR18],
    queryFn: ({ pageParam }) =>
      listFavorites(database, {
        collectionId,
        showR18,
        limit: pageSize,
        offset: pageParam * pageSize,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, page) =>
      (page + 1) * pageSize < last.total ? page + 1 : undefined,
  });
}

/** 這件作品有沒有收藏；還沒讀到時是 undefined */
export function useIsFavorite(artwork: NekomaidArtwork) {
  return useQuery({
    queryKey: ["library", "favorite-keys"],
    queryFn: () => favoriteKeys(database),
  }).data?.has(artworkKey(artwork));
}

export function useCollectionIds(artwork: NekomaidArtwork) {
  const id = artworkIdOf(artwork);
  return (
    useQuery({
      queryKey: ["library", "collection-ids", id],
      queryFn: () => collectionIdsOf(database, id),
      placeholderData: keepPreviousData,
    }).data ?? []
  );
}
