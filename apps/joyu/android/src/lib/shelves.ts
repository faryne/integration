import { isUpcoming, jstDatePlus } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

export interface VideoShelf {
  label: string;
  videos: Video[];
}

/** 一排片架最多放幾部；再多就往下多擺一排 */
const ROW_SIZE = 24;

/** 今年依月份、往年依年份；用番號找到的可能還沒配信 */
function groupLabel(video: Video) {
  if (isUpcoming(video)) return "即將發售";
  const [year, month] = video.vod_date.split(/[/-]/);
  if (!month) return "日期未提供";
  return year === jstDatePlus(0).slice(0, 4)
    ? `${Number(month)} 月`
    : `${year} 年`;
}

/** 照原順序把影片依月份、年份分組（呼叫端已經照日期排好） */
export function groupShelves(videos: Video[]): VideoShelf[] {
  const groups = new Map<string, Video[]>();
  for (const video of videos) {
    const label = groupLabel(video);
    groups.set(label, [...(groups.get(label) ?? []), video]);
  }
  return [...groups].map(([label, videos]) => ({ label, videos }));
}

/** 同一組的片分成幾排；繼續載入時只會往後加，前面幾排不變 */
export function shelfRows(videos: Video[]): Video[][] {
  const rows: Video[][] = [];
  for (let i = 0; i < videos.length; i += ROW_SIZE)
    rows.push(videos.slice(i, i + ROW_SIZE));
  return rows;
}
