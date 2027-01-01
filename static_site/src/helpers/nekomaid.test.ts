import { expect, test } from "vitest";

import {
  artworkPath,
  externalArtworkUrl,
  nekomaidTargetPath,
  relatedTags,
} from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";

const artwork = (from: string, artwork_id: string) =>
  ({ from, author_id: "8790", artwork_id }) as NekomaidArtwork;

test("TINAMI 的本站與來源站網址都不帶 ti 前綴", () => {
  const item = artwork("tinami", "ti1197932");
  expect(artworkPath(item)).toBe("/nekomaid/tinami/8790/1197932");
  expect(externalArtworkUrl(item)).toBe("https://www.tinami.com/view/1197932");
});

test("其他來源站的作品 ID 照原樣", () => {
  const item = artwork("nico", "im123");
  expect(artworkPath(item)).toBe("/nekomaid/nico/8790/im123");
  expect(externalArtworkUrl(item)).toBe(
    "https://seiga.nicovideo.jp/seiga/im123",
  );
});

test("沒有作品 ID 時是畫師頁", () => {
  expect(nekomaidTargetPath("tinami", "8790")).toBe("/nekomaid/tinami/8790");
});

test("相關 tag：後端統計的排前面、不重複，也不含正在搜尋的 tag", () => {
  const artworks = [{ tags: ["貓", "夜景"] } as NekomaidArtwork];
  expect(
    relatedTags({ relative_tags: ["原創", "貓"], artworks }, ["原創"]),
  ).toEqual(["貓", "夜景"]);
  expect(relatedTags()).toEqual([]);
});
