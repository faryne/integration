import { describe, expect, it } from "vitest";

import { activeFilterLabels, normalizeSearch } from "./searchForm.ts";

const empty = {
  site: "",
  tag: "",
  rating: "",
  type: "",
  wallpaper: "",
  minWidth: "",
};

describe("activeFilterLabels", () => {
  it("沒有條件時是空的，tag 不算在內", () => {
    expect(activeFilterLabels({ ...empty, tag: "貓" })).toEqual([]);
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
  it("去掉 tag 前後空白", () => {
    expect(normalizeSearch({ ...empty, tag: " 貓 " }).tag).toBe("貓");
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
