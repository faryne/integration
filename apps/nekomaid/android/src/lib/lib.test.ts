import { expect, test } from "vitest";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { splitColumns } from "@app/lib/masonry.ts";
import { artworkThumb, isVideoPhoto } from "@app/lib/photo.ts";
import {
  emptyFilters,
  filtersFromParams,
  filtersToSearch,
  toSearchRequest,
} from "@app/lib/searchFilters.ts";

const artwork = (id: string, width: number, height: number) =>
  ({
    artwork_id: id,
    author_id: "1",
    from: "pixiv",
    title: id,
    tags: [],
    photos: [{ url: "", width, height }],
  }) as NekomaidArtwork;

test("設定沒開 R18 時，網址帶 R18 也只查全年齡", () => {
  const filters = filtersFromParams(new URLSearchParams("rating=3"));
  expect(toSearchRequest(filters, false, {}).rating).toBe("2");
  expect(toSearchRequest(filters, true, {}).rating).toBe("3");
  expect(toSearchRequest(emptyFilters, false, {}).rating).toBe("2");
});

test("動圖不帶桌布條件，沒選桌布比例時不帶最小寬度", () => {
  const base = { ...emptyFilters, wallpaper: "16:9", min_width: "1920" };
  expect(filtersToSearch({ ...base, type: "ugoira" })).toBe("?type=ugoira");
  expect(filtersToSearch({ ...base, wallpaper: "" })).toBe("");
  expect(filtersToSearch(base)).toBe("?wallpaper=16%3A9&min_width=1920");
});

test("在畫師頁用路徑指定來源站，不重複帶 sites", () => {
  const request = toSearchRequest({ ...emptyFilters, site: "nico" }, false, {
    site: "pixiv",
    authorId: "9",
  });
  expect(request).toMatchObject({ site: "pixiv", authorId: "9", sites: "" });
});

test("瀑布流補下一頁時，前面的作品不換欄，重複的作品只留一份", () => {
  const first = [
    artwork("a", 1, 2),
    artwork("b", 1, 1),
    artwork("c", 1, 1),
    artwork("d", 2, 1),
  ];
  const before = splitColumns(first);
  const after = splitColumns([...first, first[3], artwork("e", 1, 1)]);
  before.forEach((column, index) =>
    expect(after[index].slice(0, column.length)).toEqual(column),
  );
  expect(after.flat()).toHaveLength(5);
});

test("簽名網址也認得出動圖", () => {
  expect(isVideoPhoto({ url: "https://cdn/a.webm?Policy=x.jpg" })).toBe(true);
  expect(isVideoPhoto({ url: "https://cdn/a.jpg?x=.webp" })).toBe(false);
});

test("舊作品的 http 縮圖換成 https，沒有縮圖時不出錯", () => {
  const item = artwork("a", 1, 1);
  expect(artworkThumb(item)).toBeUndefined();
  expect(artworkThumb({ ...item, thumb: "http://cdn/a.jpg" })).toBe(
    "https://cdn/a.jpg",
  );
});
