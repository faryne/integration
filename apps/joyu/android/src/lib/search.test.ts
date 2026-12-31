import { expect, it } from "vitest";

import {
  actressFilterTexts,
  actressSearchParams,
  type ActressFilters,
  type SearchState,
  videoSearchParams,
} from "@app/lib/search.ts";

const state = (patch: Partial<SearchState>): SearchState => ({
  segment: "video",
  keyword: "",
  video: { tag: [], maker: [], label: [], series: [], director: [] },
  actress: {},
  ...patch,
});

it("番號用番號查，其他當關鍵字", () => {
  expect(videoSearchParams(state({ keyword: " snos421 " }))).toEqual({
    no: "SNOS-421",
  });
  expect(videoSearchParams(state({ keyword: "Clarity" }))).toEqual({
    keyword: "Clarity",
  });
  expect(videoSearchParams(state({}))).toEqual({});
});

it("女優的條件", () => {
  const actress = {
    cups: ["D", "F"],
    height: [166, 0],
    w: [58, 58],
    birth_years: [1995, 2000],
  } satisfies ActressFilters;
  expect(actressSearchParams(state({ actress }))).toEqual({
    cups: "D,F",
    height: [166, 0],
    w: [58, 58],
    birth_years: [1995, 2000],
  });
  expect(actressFilterTexts(actress)).toEqual([
    "D、F 罩杯",
    "身高 166 cm 以上",
    "腰圍 58 cm",
    "出生年份 1995–2000 年",
  ]);
});
