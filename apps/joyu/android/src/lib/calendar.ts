import type { UpcomingDateCount } from "@/apis/av/upcoming.ts";
import { jstDatePlus } from "@/helpers/upcoming.ts";

import type { AppVideo } from "@app/lib/video.ts";

export const weekdays = [..."日一二三四五六"];

export interface CalendarDay {
  /** yyyy-MM-dd */
  date: string;
  /** 月初與第一格帶月份，其他只有日 */
  label: string;
  count: number;
  today: boolean;
}

/** 一次五週：從這週日開始，涵蓋後端提供的未來 30 天，不用切換月份 */
export function buildCalendar(counts: UpcomingDateCount[]): CalendarDay[] {
  const today = jstDatePlus(0);
  const weekday = weekdayOf(today);
  const countOf = new Map(counts.map(({ date, count }) => [date, count]));
  return Array.from({ length: 35 }, (_, i) => {
    const date = jstDatePlus(i - weekday);
    const [, month, day] = date.split("-").map(Number);
    return {
      date,
      label: i === 0 || day === 1 ? `${month}/${day}` : String(day),
      count: countOf.get(date) ?? 0,
      today: date === today,
    };
  });
}

export const weekdayOf = (date: string) =>
  new Date(`${date}T00:00:00Z`).getUTCDay();

/** 2027-01-08 → 1 月 8 日 週五 */
export function longDate(date: string) {
  const [, month, day] = date.split("-").map(Number);
  return `${month} 月 ${day} 日 週${weekdays[weekdayOf(date)]}`;
}

/** 日期往後一天，給不含當天的 end_date 用 */
export function nextDate(date: string) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

export const isoDate = (video: AppVideo) => video.vod_date.replace(/\//g, "-");

/** 後端沒有「只看我追蹤的」每日部數，由抓回來的影片自己數 */
export function countByDate(videos: AppVideo[]): UpcomingDateCount[] {
  const counts = new Map<string, number>();
  for (const video of videos) {
    const date = isoDate(video);
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  return [...counts]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** 多位女優共演的片會重複出現，只留一部 */
export const uniqueVideos = <T extends AppVideo>(videos: T[]) => [
  ...new Map(videos.map((video) => [video.no, video])).values(),
];
