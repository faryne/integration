import { expect, test } from "vitest";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import {
  countNewArtworks,
  isListStale,
  refreshMessage,
} from "@app/lib/listRefresh.ts";
import { pullDistance, pullThreshold } from "@app/lib/usePullGesture.ts";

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
