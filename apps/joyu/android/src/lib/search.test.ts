import { expect, it } from "vitest";

import {
  actressSearchParams,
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

it("女優的身高與罩杯", () => {
  expect(
    actressSearchParams(state({ actress: { height: 2, cups: 1 } })),
  ).toEqual({ height: [166, 0], cups: "D,E" });
});
