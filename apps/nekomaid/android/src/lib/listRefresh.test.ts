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

test("更新途中列表被重新載入或作廢時，晚到的舊結果不會蓋掉新資料", async () => {
  const request = toSearchRequest(emptyFilters, true, {});
  const queryKey = nekomaidListKey(request);
  const page = (id: string, loaded_at: number) =>
    ({
      data: { artworks: [artwork(id, 1)] },
      loaded_at,
      per_page: 30,
    }) as unknown as NekomaidListPage;
  const show = (item: NekomaidListPage) =>
    queryClient.setQueryData(queryKey, { pages: [item], pageParams: [""] });
  const shown = () =>
    queryClient.getQueryData<{ pages: NekomaidListPage[] }>(queryKey)?.pages[0];
  /** 開始更新，等 during 做完才讓 API 回應 */
  const refreshWhile = async (during: () => void, canApply = () => true) => {
    let respond = (_page: NekomaidListPage) => {};
    vi.mocked(fetchNekomaidListPage).mockReturnValueOnce(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
    const result = refreshList(request, canApply);
    during();
    respond(page("舊的更新", Date.now()));
    return result;
  };
  const before = page("原本", 0);
  const reloaded = page("重新載入", Date.now() + 1000);

  show(before);
  expect(await refreshWhile(() => show(reloaded))).toBeNull();
  expect(shown()).toEqual(reloaded);

  show(before);
  expect(
    await refreshWhile(
      () => {},
      () => false,
    ),
  ).toBeNull();
  expect(shown()).toEqual(before);

  expect(await refreshWhile(() => {})).not.toBeNull();
  expect(shown()?.data.artworks?.[0].artwork_id).toBe("舊的更新");
  queryClient.clear();
});
