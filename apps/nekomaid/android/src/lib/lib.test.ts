import { expect, test } from "vitest";

import { isNewerVersion, releaseNoteItems } from "@/helpers/appRelease.ts";
import { parseNekomaidTargetUrl } from "@/helpers/nekomaidForbidden.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { appLinkTarget } from "@app/lib/appLinks.ts";
import { cacheLimits, formatCacheSize } from "@app/lib/imageCache.ts";
import { splitColumns } from "@app/lib/masonry.ts";
import { getPagePosition, setPagePosition } from "@app/lib/pagePosition.ts";
import {
  artworkThumb,
  isVideoPhoto,
  photoFile,
  photoInfo,
} from "@app/lib/photo.ts";
import { toRetrieveResult } from "@app/lib/retrieve.ts";
import { restoreRecords } from "@app/lib/retrieveHistory.ts";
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
  // 手機直式沒有 1920 這個寬度
  const phone = { ...base, wallpaper: "phone" };
  expect(filtersToSearch(phone)).toBe("?wallpaper=phone");
  expect(filtersToSearch({ ...phone, min_width: "1080" })).toBe(
    "?wallpaper=phone&min_width=1080",
  );
});

test("關鍵字與 tag 轉成網址再讀回來不變，並帶給 API", () => {
  const filters = {
    ...emptyFilters,
    keyword: "夏",
    tags: ["原神", "水着"],
    excludeTags: ["C100"],
    type: "manga",
  };
  const search = filtersToSearch(filters);
  expect(filtersFromParams(new URLSearchParams(search))).toEqual(filters);
  expect(toSearchRequest(filters, true, {})).toMatchObject({
    q: "夏",
    tags: ["原神", "水着"],
    exclude_tags: ["C100"],
    type: "manga",
  });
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

test("有 480 縮圖就優先用，還沒補做的退回原本的縮圖", () => {
  const item = { ...artwork("a", 1, 1), thumb: "https://cdn/a_thumb.jpg" };
  expect(
    artworkThumb({ ...item, thumb_480: "https://cdn/a_thumb480.jpg" }),
  ).toBe("https://cdn/a_thumb480.jpg");
  expect(artworkThumb({ ...item, thumb_480: "" })).toBe(
    "https://cdn/a_thumb.jpg",
  );
});

test("從各站分享的文字裡找出作品", () => {
  const cases: [string, string[] | null][] = [
    [
      "花田 | 畫師 #pixiv https://www.pixiv.net/artworks/123?utm=x",
      ["pixiv", "", "123"],
    ],
    ["https://www.pixiv.net/en/artworks/123", ["pixiv", "", "123"]],
    ["https://www.pixiv.net/i/123", ["pixiv", "", "123"]],
    [
      "https://www.pixiv.net/member_illust.php?mode=medium&illust_id=123",
      ["pixiv", "", "123"],
    ],
    ["https://sp.seiga.nicovideo.jp/seiga/im123", ["nico", "", "im123"]],
    ["題名 https://nico.ms/im123 #ニコニコ", ["nico", "", "im123"]],
    ["https://www.tinami.com/view/123", ["tinami", "", "123"]],
    ["https://neko.maid.tw/pixiv/9/123", ["pixiv", "9", "123"]],
    ["https://www.pixiv.net/users/9", ["pixiv", "9", ""]],
    ["今天天氣很好", null],
  ];
  for (const [text, expected] of cases)
    expect(parseNekomaidTargetUrl(text), text).toEqual(expected);
});

test("抓圖 API 的回應轉成紀錄狀態", () => {
  const url = "https://neko.maid.tw/pixiv/9/123";
  const path = "/pixiv/9/123";
  expect(toRetrieveResult(201, { url })).toEqual({ status: "done", path });
  expect(toRetrieveResult(202, { url })).toEqual({ status: "queued", path });
  expect(toRetrieveResult(208, { url })).toEqual({ status: "exists", path });
  // 舊版後端的 208 沒有網址
  expect(toRetrieveResult(208, { error: "x" }).status).toBe("exists");
  expect(toRetrieveResult(403, { error: "x" }).status).toBe("forbidden");
  expect(toRetrieveResult(429, { error: "太頻繁" }).message).toBe("太頻繁");
  expect(toRetrieveResult(500, { error: "failed to" }).message).not.toBe(
    "failed to",
  );
});

test("App 被關掉時還在等回應的紀錄，重開後可以重抓", () => {
  const base = { site: "pixiv", artworkId: "1", createdAt: 0 };
  const restored = restoreRecords([
    { ...base, status: "sending" },
    { ...base, status: "queued" },
  ]);
  expect(restored.map(({ status }) => status)).toEqual(["failed", "queued"]);
});

test("存檔的檔名與格式", () => {
  const item = artwork("123", 1, 1);
  const photo = (url: string) => ({ url });
  expect(
    photoFile({ ...item, photos: [photo("https://cdn/a.webm?P=x.jpg")] }, 0),
  ).toMatchObject({ fileName: "pixiv_123.webm", mimeType: "video/webm" });
  expect(
    photoFile(
      { ...item, photos: [photo("https://cdn/a.png"), photo("https://cdn/b")] },
      1,
    ),
  ).toMatchObject({ fileName: "pixiv_123_p02.jpg", mimeType: "image/jpeg" });
});

test("快取用量", () => {
  expect(formatCacheSize(0)).toBe("0 MB");
  expect(formatCacheSize(2.54 * 1024 ** 2)).toBe("2.5 MB");
  expect(formatCacheSize(128.4 * 1024 ** 2)).toBe("128 MB");
  expect(cacheLimits.map(formatCacheSize)).toEqual([
    "500 MB",
    "1 GB",
    "2 GB",
    "5 GB",
  ]);
});

test("版本用數字比較，只有較新的才算更新", () => {
  expect(isNewerVersion("1.10.0", "1.9.3")).toBe(true);
  expect(isNewerVersion("2.0.0", "1.9.3")).toBe(true);
  expect(isNewerVersion("1.9.3", "1.9.3")).toBe(false);
  expect(isNewerVersion("1.9.3", "1.10.0")).toBe(false);
});

test("更新內容拆成一項一項", () => {
  expect(releaseNoteItems("- 修正 A\r\n\n- 新增 B-1\n")).toEqual([
    "修正 A",
    "新增 B-1",
  ]);
});

test("圖片資訊看得懂帶簽章的網址，沒有資料的欄位留空", () => {
  expect(
    photoInfo({
      url: "https://cdn/a.png?Policy=x.y",
      width: 2000,
      height: 3000,
      size: 4299162,
    }),
  ).toEqual({ dimensions: "2000 × 3000", fileSize: "4.10 MB", format: "PNG" });
  expect(photoInfo({ url: "https://cdn/a.webm?Policy=x" })).toEqual({
    dimensions: "",
    fileSize: "",
    format: "WebM",
  });
  expect(photoInfo({ url: "https://cdn/a" }).format).toBe("");
});

test("網站連結轉成 App 裡的頁面與第幾張", () => {
  const site = "https://neko.maid.tw";
  expect(appLinkTarget(`${site}/pixiv/12/345?p=3`)).toEqual({
    pageKey: "pixiv/12/345",
    path: "/pixiv/12/345",
    index: 2,
  });
  expect(appLinkTarget(`${site}/tinami/9`)).toEqual({
    pageKey: "tinami/9",
    path: "/tinami/9",
    index: 0,
  });
  expect(appLinkTarget(`${site}/tools/app`)).toBeNull();
  expect(appLinkTarget(`${site}.example/pixiv/12/345`)).toBeNull();
});

test("畫師頁連結保留搜尋條件，翻頁位置等其他參數不帶", () => {
  const search =
    "tag=cat&exclude_tags=dog&q=夏&rating=2&type=manga&wallpaper=phone&min_width=1080";
  const path = appLinkTarget(
    `https://neko.maid.tw/pixiv/12?${search}&site=nico&cursor=abc&utm=1`,
  )!.path;
  const [pathname, query] = path.split("?");
  expect(pathname).toBe("/pixiv/12");
  expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
    tags: "cat",
    exclude_tags: "dog",
    q: "夏",
    rating: "2",
    type: "manga",
    wallpaper: "phone",
    min_width: "1080",
  });
});

test("連結的張數超過作品張數時停在最後一張", () => {
  setPagePosition("pixiv/12/345", 998);
  expect(getPagePosition("pixiv/12/345", 3)).toBe(2);
  expect(getPagePosition("pixiv/12/345", 0)).toBe(0);
  expect(getPagePosition("沒看過的", 3)).toBe(0);
});
