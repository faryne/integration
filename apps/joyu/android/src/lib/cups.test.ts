import { expect, it } from "vitest";

import { cupOptions, cupsText, parseCups, typedCups } from "@app/lib/cups.ts";

it("打的字拆成罩杯", () => {
  expect(parseCups("k、m, AA")).toEqual(["K", "M", "AA"]);
  expect(parseCups("KMK")).toEqual(["K", "M"]);
  expect(parseCups("、")).toEqual([]);
});

it("只有選項沒涵蓋的算自己打的", () => {
  const large = cupOptions.at(-1)!.cups;
  expect(typedCups(["D", "K", "M"])).toEqual(["K", "M"]);
  expect(typedCups(["D", ...large])).toEqual([]);
  expect(cupsText(["D", "K"])).toBe("D、K 罩杯");
  expect(cupsText(["D", ...large])).toBe("D、K 以上 罩杯");
});
