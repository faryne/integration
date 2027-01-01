import type { InfiniteData } from "@tanstack/react-query";

import {
  fetchNekomaidListPage,
  type NekomaidListPage,
  type NekomaidListRequest,
  nekomaidListKey,
} from "@/apis/nekomaid/search.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { artworkKey } from "@app/lib/photo.ts";
import { queryClient } from "@app/lib/queryClient.ts";
import { createStore } from "@app/lib/store.ts";

/** 列表每次從頭重新載入就加一；世代變了，之前開始的更新就作廢 */
const generation = createStore(0);
export const useListGeneration = generation.use;

/**
 * 從頭重新載入列表：指定條件時只載入那一份，不指定就全部。
 * 重新載入一律走這裡，不要直接 resetQueries，否則進行中的更新會取消新的請求。
 */
export function resetLists(request?: NekomaidListRequest) {
  generation.set(generation.get() + 1);
  return queryClient.resetQueries(
    request
      ? { exact: true, queryKey: nekomaidListKey(request) }
      : { queryKey: ["nekomaid", "infinite-search"] },
  );
}

/** 列表超過這麼久就算舊的，回到 App 時自動更新 */
const staleAfter = 30 * 60_000;

export function isListStale(loadedAt: number | undefined, now = Date.now()) {
  return loadedAt !== undefined && now - loadedAt >= staleAfter;
}

/** 新的第一頁裡，比原本列表最新的作品還新、而且原本沒有的件數 */
export function countNewArtworks(
  previous: NekomaidArtwork[],
  latest: NekomaidArtwork[],
) {
  const known = new Set(previous.map(artworkKey));
  // 作品刪除後，後面的舊作品會遞補進第一頁，要用抓圖時間排除
  const newest = Math.max(0, ...previous.map((item) => item.published_dt ?? 0));
  return latest.filter(
    (item) =>
      !known.has(artworkKey(item)) && (item.published_dt ?? 0) >= newest,
  ).length;
}

/** 更新完成的提示；桌布條件依寬度排序，新作品不一定在第一頁，不報件數 */
export function refreshMessage(
  newCount: number,
  pageSize: number,
  sortedByWidth: boolean,
) {
  if (sortedByWidth) return "已更新";
  if (!newCount) return "已經是最新的，沒有新作品";
  const more = newCount >= pageSize ? "以上" : "";
  return `已更新，有 ${newCount} 件${more}新作品`;
}

/**
 * 重抓第一頁並換掉整份列表；抓到之前保留原本的內容，失敗時也不會變成空白。
 * canApply 回傳 false，或等待期間列表開始重新載入時，放棄結果並回傳 null。
 */
export async function refreshList(
  request: NekomaidListRequest,
  canApply: () => boolean,
) {
  const queryKey = nekomaidListKey(request);
  const started = generation.get();
  const isValid = () => generation.get() === started && canApply();
  const page = await fetchNekomaidListPage(request);
  if (!isValid()) return null;
  // 同時在載入下一頁的話先取消，否則它完成時會把舊列表寫回來
  await queryClient.cancelQueries({ exact: true, queryKey });
  // 取消時也有等待，要再確認一次
  if (!isValid()) return null;
  const previous =
    queryClient.getQueryData<InfiniteData<NekomaidListPage>>(queryKey);
  queryClient.setQueryData<InfiniteData<NekomaidListPage>>(queryKey, {
    pages: [page],
    pageParams: [""],
  });
  const latest = page.data.artworks ?? [];
  return {
    newCount: countNewArtworks(
      previous?.pages.flatMap((item) => item.data.artworks ?? []) ?? [],
      latest,
    ),
    pageSize: page.per_page,
  };
}
