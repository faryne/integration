import { describe, expect, it } from "vitest";

import {
  activeFilters,
  emptySearch as empty,
  type NekomaidSearchFormValue,
  normalizeSearch,
  removeFilter,
  searchParamsOf,
  searchValueFromParams,
} from "./searchForm.ts";

const activeFilterLabels = (value: NekomaidSearchFormValue) =>
  activeFilters(value).map(({ label }) => label);

describe("activeFilters", () => {
  it("沒有條件時是空的，tag 不算在內", () => {
    expect(activeFilterLabels({ ...empty, tags: ["貓"] })).toEqual([]);
  });

  it("列出套用的條件名稱", () => {
    expect(
      activeFilterLabels({
        ...empty,
        site: "nico",
        rating: "2",
        wallpaper: "phone",
        minWidth: "1080",
      }),
    ).toEqual(["Niconico 靜畫", "全年齡向", "手機直式", "寬 1080 px 以上"]);
  });

  it("網址帶了不認得的值時直接顯示", () => {
    expect(activeFilterLabels({ ...empty, wallpaper: "21:9" })).toEqual([
      "21:9",
    ]);
  });
});

describe("normalizeSearch", () => {
  it("去掉關鍵字與 tag 前後空白", () => {
    expect(
      normalizeSearch({ ...empty, keyword: " 海 ", tags: [" 貓 ", ""] }),
    ).toEqual({ ...empty, keyword: "海", tags: ["貓"] });
  });

  it("動圖不帶桌布條件", () => {
    expect(
      normalizeSearch({
        ...empty,
        type: "ugoira",
        wallpaper: "16:9",
        minWidth: "1920",
      }),
    ).toEqual({ ...empty, type: "ugoira" });
  });
});

describe("網址參數", () => {
  const value = { ...empty, tags: ["貓"], wallpaper: "16:9", minWidth: "1920" };

  it("轉成網址再讀回來不變，空的條件不帶", () => {
    const params = searchParamsOf(value, "next");
    expect([...params.keys()]).toEqual([
      "tags",
      "wallpaper",
      "min_width",
      "cursor",
    ]);
    expect(searchValueFromParams(params)).toEqual(value);
  });

  it("來源站在路徑上時不看 site 參數", () => {
    const params = new URLSearchParams("site=nico&tags=貓");
    expect(searchValueFromParams(params, "pixiv")).toEqual({
      ...empty,
      tags: ["貓"],
    });
  });
});

describe("removeFilter", () => {
  it("拿掉桌布比例時連最小寬度一起拿掉", () => {
    expect(
      removeFilter(
        { ...empty, rating: "2", wallpaper: "16:9", minWidth: "1920" },
        "wallpaper",
      ),
    ).toEqual({ ...empty, rating: "2" });
  });
});
