import type { ActressSearchRequest } from "@/apis/av/actress_search.ts";
import type { VideoSearchRequest } from "@/apis/av/video_search.ts";
import { joyuVideoCode } from "@/helpers/joyu.ts";

import { goTab } from "@app/lib/navigation.ts";
import { createStore } from "@app/lib/store.ts";

export type VideoFilterKey = "tag" | "maker" | "label" | "series" | "director";
export type VideoFilters = Record<VideoFilterKey, string[]>;

/** [最小, 最大]，0 代表該側不限，跟後端相同 */
export type Range = [number, number];
/** 跟後端的參數同名 */
export type ActressRangeKey = "height" | "b" | "w" | "h" | "birth_years";

export interface ActressFilters extends Partial<
  Record<ActressRangeKey, Range>
> {
  /** 主題 JSON 的檔名與標題；主題是另一份名單，選了就不套用其他條件 */
  topic?: { file: string; label: string };
  /** 符合任一個就算 */
  cups?: string[];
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

/** 篩選可以單獨選的罩杯；再大的人很少，合成一個選項 */
export const cupOptions = [
  ...[..."ABCDEFGHIJ"].map((cup) => ({ label: cup, cups: [cup] })),
  { label: "K 以上", cups: [..."KLMNOPQRSTUVWXYZ"] },
];

const cm = { unit: "cm", from: " 以上", to: " 以下" };

/** 可以自訂範圍的條件；min、max 是滑桿的兩端，拉到底就是不限 */
export const actressRanges: {
  key: ActressRangeKey;
  label: string;
  min: number;
  max: number;
  /** 顯示文字：單位、只有下限、只有上限 */
  unit: string;
  from: string;
  to: string;
}[] = [
  { key: "height", label: "身高", min: 140, max: 180, ...cm },
  { key: "b", label: "胸圍", min: 70, max: 115, ...cm },
  { key: "w", label: "腰圍", min: 48, max: 80, ...cm },
  { key: "h", label: "臀圍", min: 74, max: 110, ...cm },
  {
    key: "birth_years",
    label: "出生年份",
    min: 1960,
    max: new Date().getFullYear() - 18,
    unit: "年",
    from: "以後",
    to: "以前",
  },
];

/** 範圍的顯示文字，例如「160–165 cm」「2000 年以後」 */
export function rangeText(
  range: Range | undefined,
  { unit, from, to }: { unit: string; from: string; to: string },
) {
  const [min, max] = range ?? [0, 0];
  if (min && max) return `${min === max ? min : `${min}–${max}`} ${unit}`;
  if (min) return `${min} ${unit}${from}`;
  if (max) return `${max} ${unit}${to}`;
  return "不限";
}

/** 目前的女優條件，列在結果的人數後面 */
export function actressFilterTexts({ cups = [], ...filters }: ActressFilters) {
  const picked = cupOptions.filter((option) => cups.includes(option.cups[0]));
  return [
    ...(picked.length > 0
      ? [`${picked.map(({ label }) => label).join("、")} 罩杯`]
      : []),
    ...actressRanges
      .filter(({ key }) => filters[key])
      .map((range) => `${range.label} ${rangeText(filters[range.key], range)}`),
  ];
}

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
  if (actress.cups) params.cups = actress.cups.join(",");
  for (const { key } of actressRanges)
    if (actress[key]) params[key] = actress[key];
  return params;
}
