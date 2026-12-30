import { isUpcoming, jstDatePlus, shortDate } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

export interface VideoShelf {
  key: string;
  label: string;
  videos: Video[];
}

/** 一排片架最多放幾部；再多就換下一排，用日期區間標示 */
const SHELF_SIZE = 24;

/** 今年依月份、往年依年份；用番號找到的可能還沒配信 */
function groupLabel(video: Video) {
  if (isUpcoming(video)) return "即將發售";
  const [year, month] = video.vod_date.split(/[/-]/);
  if (!month) return "日期未提供";
  return year === jstDatePlus(0).slice(0, 4)
    ? `${Number(month)} 月`
    : `${year} 年`;
}

/** 照原順序把影片分成一排排片架（呼叫端已經照日期排好） */
export function groupShelves(videos: Video[]): VideoShelf[] {
  const groups = new Map<string, Video[]>();
  for (const video of videos) {
    const label = groupLabel(video);
    groups.set(label, [...(groups.get(label) ?? []), video]);
  }
  return [...groups].flatMap(([label, group]) => {
    if (group.length <= SHELF_SIZE)
      return [{ key: `${label}-0`, label, videos: group }];
    const shelves: VideoShelf[] = [];
    for (let i = 0; i < group.length; i += SHELF_SIZE) {
      const part = group.slice(i, i + SHELF_SIZE);
      shelves.push({
        key: `${label}-${i}`,
        label: `${label}（${dateRange(part)}）`,
        videos: part,
      });
    }
    return shelves;
  });
}

function dateRange(videos: Video[]) {
  const first = shortDate(videos[0].vod_date);
  const last = shortDate(videos.at(-1)!.vod_date);
  return first === last ? first : `${first}–${last}`;
}
