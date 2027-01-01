import { InfiniteQueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";

import {
  fetchNekomaidListPage,
  type NekomaidListPage,
  nekomaidListKey,
} from "@/apis/nekomaid/search.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import {
  countNewArtworks,
  isListStale,
  refreshList,
  refreshMessage,
  resetLists,
} from "@app/lib/listRefresh.ts";
import { queryClient } from "@app/lib/queryClient.ts";
import { emptyFilters, toSearchRequest } from "@app/lib/searchFilters.ts";
import { pullDistance, pullThreshold } from "@app/lib/usePullGesture.ts";

vi.mock("@/apis/nekomaid/search.ts", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchNekomaidListPage: vi.fn(),
}));

const artwork = (id: string, published_dt: number) =>
  ({
    artwork_id: id,
    author_id: "1",
    from: "pixiv",
    published_dt,
  }) as NekomaidArtwork;

test("只算比原本列表更新的作品，遞補進來的舊作品不算", () => {
  const previous = [artwork("c", 30), artwork("b", 20)];
  const latest = [artwork("d", 40), artwork("c", 30), artwork("a", 10)];
  expect(countNewArtworks(previous, latest)).toBe(1);
  expect(countNewArtworks(previous, previous)).toBe(0);
  expect(countNewArtworks([], latest)).toBe(3);
});

test("列表超過 30 分鐘才算舊的，還沒載入不算", () => {
  expect(isListStale(0, 30 * 60_000)).toBe(true);
  expect(isListStale(0, 30 * 60_000 - 1)).toBe(false);
  expect(isListStale(undefined)).toBe(false);
});

test("更新完成的提示", () => {
  expect(refreshMessage(7, 30, false)).toBe("已更新，有 7 件新作品");
  expect(refreshMessage(30, 30, false)).toBe("已更新，有 30 件以上新作品");
  expect(refreshMessage(0, 30, false)).toBe("已經是最新的，沒有新作品");
  expect(refreshMessage(0, 30, true)).toBe("已更新");
});

test("往上滑不會拉開列表，拉得夠遠才到更新門檻", () => {
  expect(pullDistance(-50)).toBe(0);
  expect(pullDistance(100)).toBeLessThan(pullThreshold);
  expect(pullDistance(1000)).toBeGreaterThan(pullThreshold);
});

test("更新途中重新載入或作廢時，晚到的舊結果不會取消新請求或蓋掉資料", async () => {
  const request = toSearchRequest(emptyFilters, true, {});
  const queryKey = nekomaidListKey(request);
  const page = (id: string) =>
    ({
      data: { artworks: [artwork(id, 1)] },
      loaded_at: 0,
      per_page: 30,
    }) as unknown as NekomaidListPage;
  const before = page("原本");
  const stale = page("舊的更新");
  const reloaded = page("重新載入");
  /** 下一次呼叫 API 時不馬上回應，呼叫回傳的函式才回應 */
  const holdResponse = () => {
    let respond = (_page: NekomaidListPage) => {};
    vi.mocked(fetchNekomaidListPage).mockReturnValueOnce(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
    return (item: NekomaidListPage) => respond(item);
  };
  // 模擬畫面上正在顯示的列表：resetQueries 只會重抓有人在看的查詢
  const observer = new InfiniteQueryObserver(queryClient, {
    getNextPageParam: () => undefined,
    initialPageParam: "",
    queryFn: () => fetchNekomaidListPage(request),
    queryKey,
  });
  queryClient.setQueryData(queryKey, { pages: [before], pageParams: [""] });
  const unsubscribe = observer.subscribe(() => {});
  const shown = () => observer.getCurrentResult().data?.pages[0];

  // 離開頁面或換條件：保留原本的列表
  let respondRefresh = holdResponse();
  let refreshing = refreshList(request, () => false);
  respondRefresh(stale);
  expect(await refreshing).toBeNull();
  expect(shown()).toEqual(before);

  // 同一個條件重新載入，舊的更新比新請求先回應（只重載這份、全部重載都一樣）
  for (const reset of [() => resetLists(request), () => resetLists()]) {
    respondRefresh = holdResponse();
    refreshing = refreshList(request, () => true);
    const respondReload = holdResponse();
    const reloading = reset();
    respondRefresh(stale);
    expect(await refreshing).toBeNull();
    expect(observer.getCurrentResult().isFetching).toBe(true);
    respondReload(reloaded);
    await reloading;
    expect(shown()).toEqual(reloaded);
  }

  // 沒有被打斷的更新照常套用
  respondRefresh = holdResponse();
  refreshing = refreshList(request, () => true);
  respondRefresh(stale);
  expect(await refreshing).not.toBeNull();
  expect(shown()).toEqual(stale);
  unsubscribe();
  queryClient.clear();
});
