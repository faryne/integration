import { shortDate } from "@/helpers/upcoming.ts";
import type { Video } from "@/types/av.ts";

/** 存在片單的影片不帶劇照（省空間），打開時再向 API 補 */
export type AppVideo = Omit<Video, "images"> & Partial<Pick<Video, "images">>;

/** 官方番號；沒有就回空字串 */
export const makerNo = (video: AppVideo) => video.maker_no?.trim() ?? "";

export const displayNo = (video: AppVideo) =>
  makerNo(video) || video.no.toUpperCase();

export const castText = (video: AppVideo) =>
  video.actresses?.filter(Boolean).join("、") || "出演未提供";

export const durationText = (video: AppVideo) =>
  video.duration ? `${video.duration} 分鐘` : "片長未公布";

/** 配信日 2026/11/20 → 2026.11.20 */
export const dottedDate = (video: AppVideo) =>
  video.vod_date.replace(/[/-]/g, ".");

export { shortDate };

/**
 * 書背上的短片名：書背很窄，拿掉開頭的【VR】等標記、括號補充和女優名字，只留看得出是哪部片的部分；
 * 全部拿光時退回原片名
 */
export function spineTitle(video: AppVideo) {
  let title = video.title.replace(/^(【[^】]*】\s*)+/, "");
  for (const name of video.actresses ?? [])
    if (name) title = title.replaceAll(name, " ");
  title = title
    .replace(/（[^）]*）/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s・/]+|[\s・/]+$/g, "");
  return title.length > 1 ? title : video.title;
}

/** 由番號算出固定的數字，讓同一部片每次都是同一種書背顏色 */
export function stableNumber(text: string) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return hash;
}
