import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  buildCalendar,
  countByDate,
  longDate,
  nextDate,
  uniqueVideos,
} from "@app/lib/calendar.ts";
import { groupShelves } from "@app/lib/shelves.ts";
import type { AppVideo } from "@app/lib/video.ts";

const video = (no: string, vod_date: string) => ({ no, vod_date }) as AppVideo;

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

it("一個月太多片時拆成好幾排並標日期，key 不會因為繼續載入而變", () => {
  const videos = Array.from({ length: 30 }, (_, i) =>
    video(`v${i}`, `2026/12/${30 - i || 1}`),
  );
  const shelves = groupShelves(videos);
  expect(shelves.map(({ label }) => label)).toEqual([
    "12 月（12/30–12/7）",
    "12 月（12/6–12/1）",
  ]);
  expect(shelves[1].key).toBe("12 月-24");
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
