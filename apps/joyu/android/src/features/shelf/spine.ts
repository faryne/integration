import type { Video } from "@/types/av.ts";

import { stableNumber } from "@app/lib/video.ts";

/** 書背配色：底色、字色 */
const colors = [
  ["#8f3f56", "#ffffff"],
  ["#f0d3d6", "#431725"],
  ["#431725", "#f7dfe0"],
  ["#dfa79f", "#2e0f18"],
  ["#6d4a63", "#ffffff"],
  ["#f4e2d8", "#431725"],
  ["#a04a5e", "#ffffff"],
  ["#e6c7b8", "#431725"],
];

export function spineColor(video: Video) {
  const [background, color] = colors[stableNumber(video.no) % colors.length];
  return { background, color };
}

/** 書背厚度跟著片長走；最短 20 分鐘、最長 24 小時，所以要設上下限 */
export const spineWidth = (video: Video) =>
  22 + Math.max(0, Math.min(20, Math.round(((video.duration ?? 0) - 60) / 16)));

/** 抽出來的封面寬度與左右留白，要跟 Rack.css 一致 */
const FRONT = 140;
const GAP = 2;

/** 目前抽出第 focus 片（-1 是沒抽）時，整排要往左移多少，讓它盡量在中間、兩端又不留白 */
export function rackOffset(widths: number[], focus: number, viewport: number) {
  if (focus < 0) return 0;
  const total =
    widths.reduce((sum, width) => sum + width + GAP, 0) + FRONT - GAP;
  const before = widths
    .slice(0, focus)
    .reduce((sum, width) => sum + width + GAP, 0);
  const center = before + (widths[focus] + FRONT) / 2;
  return Math.min(0, Math.max(viewport - total, viewport / 2 - center));
}

/** 書背照寬度分成幾排，每排都放得進 width；全部收起來時一眼看得完 */
export function wrapSpines(videos: Video[], width: number): Video[][] {
  const rows: Video[][] = [];
  let used = Infinity;
  for (const video of videos) {
    const spine = spineWidth(video) + GAP;
    if (used + spine > width) {
      rows.push([]);
      used = 0;
    }
    rows.at(-1)!.push(video);
    used += spine;
  }
  return rows;
}

/** 抽出來那片右邊的三片會往它倒過去 */
export const leanAngle = (distance: number) =>
  [-3.6, -2.2, -1][distance - 1] ?? 0;
