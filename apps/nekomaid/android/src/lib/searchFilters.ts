import type { NekomaidSearchRequest } from "@/types/nekomaid.ts";

/** 搜尋條件；欄位名稱與網址參數沿用網站，之後分享連結可以互通 */
export interface SearchFilters {
  tag: string;
  site: string;
  rating: string;
  type: string;
  wallpaper: string;
  min_width: string;
}

export const emptyFilters: SearchFilters = {
  tag: "",
  site: "",
  rating: "",
  type: "",
  wallpaper: "",
  min_width: "",
};

const ratingGeneral = "2";
const ratingR18 = "3";
const animatedType = "ugoira";

export const siteOptions = [
  { label: "全部", value: "" },
  { label: "Pixiv", value: "pixiv" },
  { label: "Niconico 靜畫", value: "nico" },
  { label: "TINAMI", value: "tinami" },
];
export const ratingOptions = [
  { label: "不分級", value: "" },
  { label: "全年齡向", value: ratingGeneral },
  { label: "R18", value: ratingR18 },
];
export const typeOptions = [
  { label: "全部", value: "" },
  { label: "插畫", value: "illust" },
  { label: "漫畫", value: "manga" },
  { label: "動圖", value: animatedType },
];
export const wallpaperOptions = [
  { label: "全部", value: "" },
  { label: "16:10", value: "16:10" },
  { label: "16:9", value: "16:9" },
  { label: "4:3", value: "4:3" },
];
export const minWidthOptions = [
  { label: "不限", value: "" },
  { label: "1920 px", value: "1920" },
  { label: "2560 px", value: "2560" },
  { label: "3840 px", value: "3840" },
];

/** 動圖不支援桌布條件；最小寬度要搭配桌布比例，後端才會套用 */
export function normalizeFilters(filters: SearchFilters): SearchFilters {
  const wallpaper = filters.type === animatedType ? "" : filters.wallpaper;
  return {
    ...filters,
    tag: filters.tag.trim(),
    wallpaper,
    min_width: wallpaper ? filters.min_width : "",
  };
}

export const supportsWallpaper = (filters: SearchFilters) =>
  filters.type !== animatedType;

export function filtersFromParams(params: URLSearchParams): SearchFilters {
  const filters = { ...emptyFilters };
  for (const key of Object.keys(filters) as (keyof SearchFilters)[]) {
    filters[key] = params.get(key) ?? "";
  }
  return normalizeFilters(filters);
}

export function filtersToSearch(filters: SearchFilters) {
  const params = new URLSearchParams(
    Object.entries(normalizeFilters(filters)).filter(([, value]) => value),
  ).toString();
  return params && `?${params}`;
}

/** 組成 API 條件；設定沒開 R18 時一律只查全年齡，不管網址帶什麼 */
export function toSearchRequest(
  filters: SearchFilters,
  showR18: boolean,
  route: { site?: string; authorId?: string },
): Omit<NekomaidSearchRequest, "cursor"> {
  const { site, rating, ...rest } = normalizeFilters(filters);
  return {
    ...rest,
    ...route,
    sites: route.site ? "" : site,
    rating: showR18 ? rating : ratingGeneral,
  };
}
