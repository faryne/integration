import axios from "axios";
import { expect, it, vi } from "vitest";

import { fetchNekomaidAppRelease } from "./appRelease.ts";

it.each([
  ["有正式版", { data: { version: "1.0.0" } }, { version: "1.0.0" }],
  ["還沒發佈（404）", { message: "app release not found" }, null],
  ["後端還沒有這支 API，回搜尋結果", { data: { data: { items: [] } } }, null],
])("%s", async (_, data, expected) => {
  vi.spyOn(axios, "get").mockResolvedValue({ data });
  expect(await fetchNekomaidAppRelease()).toEqual(expected);
});
