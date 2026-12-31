import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Video } from "@/types/av.ts";

import {
  rackOffset,
  spineWidth,
  wrapSpines,
} from "@app/features/shelf/spine.ts";
import {
  buildCalendar,
  countByDate,
  longDate,
  nextDate,
  uniqueVideos,
} from "@app/lib/calendar.ts";
import { restItems, videoOf } from "@app/lib/lists.ts";
import { groupShelves, shelfRows } from "@app/lib/shelves.ts";

const video = (no: string, vod_date: string) => ({ no, vod_date }) as Video;

// 日本時間 2026-12-31 00:30，台灣還是 12-30：日期要以日本時間為準
beforeEach(
  () => void vi.useFakeTimers({ now: new Date("2026-12-30T15:30:00Z") }),
);
afterEach(() => void vi.useRealTimers());

it("今年依月份、往年依年份", () => {
  const shelves = groupShelves([
    video("b", "2026/12/18"),
    video("c", "2026/11/06"),
    video("d", "2025/03/01"),
  ]);
  expect(shelves.map(({ label }) => label)).toEqual([
    "12 月",
    "11 月",
    "2025 年",
  ]);
});

it("一個月再多片也只有一組，往下多擺幾排；繼續載入時前面幾排不變", () => {
  const videos = Array.from({ length: 30 }, (_, i) =>
    video(`v${i}`, `2026/12/${30 - i || 1}`),
  );
  const shelves = groupShelves(videos);
  expect(shelves.map(({ label }) => label)).toEqual(["12 月"]);
  expect(shelves[0].videos).toHaveLength(30);
  expect(shelfRows(videos).map((row) => row.length)).toEqual([24, 6]);
  expect(shelfRows(videos.slice(0, 27))[0]).toEqual(shelfRows(videos)[0]);
});

it("日曆從週日開始，一次五週，今天看日本時間", () => {
  const days = buildCalendar([{ date: "2027-01-08", count: 3 }]);
  expect(days).toHaveLength(35);
  expect(days[0]).toMatchObject({ date: "2026-12-27", label: "12/27" });
  expect(days.find(({ today }) => today)?.date).toBe("2026-12-31");
  expect(days.find(({ label }) => label === "1/1")?.date).toBe("2027-01-01");
  expect(days.find(({ count }) => count)?.date).toBe("2027-01-08");
});

it("日期文字與隔天", () => {
  expect(longDate("2027-01-08")).toBe("1 月 8 日 週五");
  expect(nextDate("2026-12-31")).toBe("2027-01-01");
});

it("共演的片只算一次", () => {
  const videos = uniqueVideos([
    video("a", "2027/01/08"),
    video("b", "2027/01/07"),
    video("a", "2027/01/08"),
  ]);
  expect(countByDate(videos)).toEqual([
    { date: "2027-01-07", count: 1 },
    { date: "2027-01-08", count: 1 },
  ]);
});

it("書背照寬度分排，抽出來之前每排都放得下", () => {
  const videos = Array.from({ length: 30 }, (_, i) => ({
    ...video(`a${i}`, ""),
    duration: 60 + i * 12,
  }));
  const rows = wrapSpines(videos, 358);
  expect(rows.flat()).toEqual(videos);
  for (const row of rows)
    expect(
      row.reduce((sum, item) => sum + spineWidth(item) + 2, 0),
    ).toBeLessThanOrEqual(358);
  expect(wrapSpines([], 358)).toEqual([]);
  expect(rackOffset([22, 30], -1, 358)).toBe(0);
});

it("展開的影片不跟前三部重複，找不到資料的仍有番號", () => {
  const item = (no: string) => ({ no, pinned: false, video: null });
  const rest = restItems([item("a")], [[item("a"), item("b")], [item("b")]]);
  expect(rest.map(({ no }) => no)).toEqual(["b"]);
  expect(videoOf(rest[0]).title).toBe("B（找不到資料）");
});
