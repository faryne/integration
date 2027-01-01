import { describe, expect, it } from "vitest";

import {
  appendConditions,
  conditionsFromParams,
  conditionSummary,
  emptyConditions,
  maxTags,
  pickTag,
  tagStateOf,
  withTag,
} from "./searchConditions.ts";

describe("網址參數", () => {
  it("轉成網址再讀回來不變，tag 裡的逗號與空白也一樣", () => {
    const value = {
      keyword: "水着 夏",
      tags: ["原神", "a,b"],
      excludeTags: ["C 100"],
    };
    const params = new URLSearchParams();
    appendConditions(params, value);
    expect(params.getAll("tags")).toEqual(["原神", "a,b"]);
    expect(
      conditionsFromParams(new URLSearchParams(params.toString())),
    ).toEqual(value);
  });

  it("舊網址的 tag 當成包含一個 tag", () => {
    expect(conditionsFromParams(new URLSearchParams("tag=原神"))).toEqual({
      ...emptyConditions,
      tags: ["原神"],
    });
  });

  it("去掉空白與重複的 tag，超過上限的不要", () => {
    const params = new URLSearchParams("tags= Eula &tags=eula&tags=");
    for (let i = 0; i < 20; i++) params.append("exclude_tags", `t${i}`);
    const value = conditionsFromParams(params);
    expect(value.tags).toEqual(["Eula"]);
    expect(value.excludeTags).toHaveLength(maxTags);
  });
});

describe("withTag", () => {
  const value = { tags: ["原神"], excludeTags: ["C100"] };

  it("從不包含換成包含時不會兩邊都有", () => {
    expect(withTag(value, "c100", "include")).toEqual({
      tags: ["原神", "c100"],
      excludeTags: [],
    });
  });

  it("取消", () => {
    const next = withTag(value, "原神", "none");
    expect(next).toEqual({ tags: [], excludeTags: ["C100"] });
    expect(tagStateOf(next, "原神")).toBe("none");
    expect(tagStateOf(next, "c100")).toBe("exclude");
  });
});

it("從建議選了 tag 就清掉打到一半的字", () => {
  expect(
    pickTag({ ...emptyConditions, keyword: "水" }, "水着", "include"),
  ).toEqual({ ...emptyConditions, tags: ["水着"] });
});

it("conditionSummary", () => {
  expect(
    conditionSummary({
      keyword: "夏",
      tags: ["原神", "水着"],
      excludeTags: ["C100"],
    }),
  ).toBe("「夏」、原神、水着，不含 C100");
  expect(conditionSummary({ ...emptyConditions, excludeTags: ["a"] })).toBe(
    "不含 a",
  );
  expect(conditionSummary(emptyConditions)).toBe("");
});
