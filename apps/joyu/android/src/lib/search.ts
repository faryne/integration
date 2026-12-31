import type { ActressSearchRequest } from "@/apis/av/actress_search.ts";
import type { VideoSearchRequest } from "@/apis/av/video_search.ts";
import { joyuVideoCode } from "@/helpers/joyu.ts";

import { goTab } from "@app/lib/navigation.ts";
import { createStore } from "@app/lib/store.ts";

export type VideoFilterKey = "tag" | "maker" | "label" | "series" | "director";
export type VideoFilters = Record<VideoFilterKey, string[]>;

export interface ActressFilters {
  /** 主題 JSON 的檔名與標題；主題是另一份名單，選了就不套用身高與罩杯 */
  topic?: { file: string; label: string };
  height?: number;
  cups?: number;
}

export interface SearchState {
  segment: "video" | "actress";
  keyword: string;
  video: VideoFilters;
  actress: ActressFilters;
}

const noVideoFilters: VideoFilters = {
  tag: [],
  maker: [],
  label: [],
  series: [],
  director: [],
};

const store = createStore<SearchState>({
  segment: "video",
  keyword: "",
  video: noVideoFilters,
  actress: {},
});

export const useSearch = store.use;
export const updateSearch = (patch: Partial<SearchState>) =>
  store.update((current) => ({ ...current, ...patch }));

export const clearSearch = () =>
  updateSearch({ keyword: "", video: noVideoFilters, actress: {} });

export const searchVideosBy = (key: VideoFilterKey, value: string) => {
  updateSearch({
    segment: "video",
    keyword: "",
    video: { ...noVideoFilters, [key]: [value] },
  });
  goTab("search");
};

export const searchActressesByTopic = (topic: ActressFilters["topic"]) => {
  updateSearch({ segment: "actress", keyword: "", actress: { topic } });
  goTab("search");
};

export const hasVideoFilters = (filters: VideoFilters) =>
  Object.values(filters).some((values) => values.length > 0);

export const hasActressFilters = (filters: ActressFilters) =>
  Object.values(filters).some((value) => value !== undefined);

/** 0 代表該側不限，跟網站的女優搜尋相同 */
export const heightRanges = [
  { label: "159 cm 以下", value: [0, 159] },
  { label: "160–165 cm", value: [160, 165] },
  { label: "166 cm 以上", value: [166, 0] },
];

export const cupGroups = [
  { label: "A–C", value: "A,B,C" },
  { label: "D–E", value: "D,E" },
  { label: "F 以上", value: "F,G,H,I,J,K,L,M,N,O,P" },
];

/** 輸入番號時用番號查；其他當片名或女優的關鍵字 */
export function videoSearchParams({
  keyword,
  video,
}: SearchState): Omit<VideoSearchRequest, "page"> {
  const text = keyword.trim();
  const code = joyuVideoCode(text);
  const params: Omit<VideoSearchRequest, "page"> = {};
  if (code) params.no = code;
  else if (text) params.keyword = text;
  for (const [key, values] of Object.entries(video))
    if (values.length > 0) params[key as VideoFilterKey] = values;
  return params;
}

export function actressSearchParams({
  keyword,
  actress,
}: SearchState): Omit<ActressSearchRequest, "page"> {
  const params: Omit<ActressSearchRequest, "page"> = {};
  if (keyword.trim()) params.name = keyword.trim();
  if (actress.height !== undefined)
    params.height = heightRanges[actress.height].value;
  if (actress.cups !== undefined) params.cups = cupGroups[actress.cups].value;
  return params;
}
