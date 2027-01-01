import type { NekomaidListRequest } from "@/apis/nekomaid/search.ts";
import {
  appendConditions,
  conditionsFromParams,
  conditionsToRequest,
  emptyConditions,
  normalizeConditions,
  type TagConditions,
} from "@/components/nekomaid/search/searchConditions.ts";

/** 搜尋條件；欄位名稱與網址參數沿用網站，之後分享連結可以互通 */
export interface SearchFilters extends TagConditions {
  site: string;
  rating: string;
  type: string;
  wallpaper: string;
  min_width: string;
}

export const emptyFilters: SearchFilters = {
  ...emptyConditions,
  site: "",
  rating: "",
  type: "",
  wallpaper: "",
  min_width: "",
};

/** 關鍵字與 tag 以外、只有一個值的條件 */
const filterFields = [
  "site",
  "rating",
  "type",
  "wallpaper",
  "min_width",
] as const;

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
  // 沒選分級時也會列出 R18，要讓人看得出來
  { label: "全部（含 R18）", value: "" },
  { label: "全年齡向", value: ratingGeneral },
  { label: "R18", value: ratingR18 },
];
export const typeOptions = [
  { label: "全部", value: "" },
  { label: "插畫", value: "illust" },
  { label: "漫畫", value: "manga" },
  { label: "動圖", value: animatedType },
];
const phoneWallpaper = "phone";
export const wallpaperOptions = [
  { label: "全部", value: "" },
  { label: "16:10", value: "16:10" },
  { label: "16:9", value: "16:9" },
  { label: "4:3", value: "4:3" },
  // 涵蓋 9:16 到 9:21，見 service/nekomaid/search.go
  { label: "手機直式", value: phoneWallpaper },
];
/** 手機直式的寬度比電腦桌布小很多，選項分開 */
export const minWidthOptions = (wallpaper: string) => [
  { label: "不限", value: "" },
  ...(wallpaper === phoneWallpaper
    ? ["1080", "1440"]
    : ["1920", "2560", "3840"]
  ).map((value) => ({ label: `${value} px`, value })),
];

/** 動圖不支援桌布條件；最小寬度要搭配桌布比例，後端才會套用。電腦與手機的寬度選項不同，換過去時清掉 */
export function normalizeFilters(filters: SearchFilters): SearchFilters {
  const wallpaper = filters.type === animatedType ? "" : filters.wallpaper;
  const hasWidth = minWidthOptions(wallpaper).some(
    ({ value }) => value === filters.min_width,
  );
  return {
    ...filters,
    ...normalizeConditions(filters),
    wallpaper,
    min_width: wallpaper && hasWidth ? filters.min_width : "",
  };
}

export const supportsWallpaper = (filters: SearchFilters) =>
  filters.type !== animatedType;

export function filtersFromParams(params: URLSearchParams): SearchFilters {
  const filters = { ...emptyFilters, ...conditionsFromParams(params) };
  for (const field of filterFields) filters[field] = params.get(field) ?? "";
  return normalizeFilters(filters);
}

export function filtersToSearch(filters: SearchFilters) {
  const params = new URLSearchParams();
  const normalized = normalizeFilters(filters);
  appendConditions(params, normalized);
  for (const field of filterFields)
    if (normalized[field]) params.set(field, normalized[field]);
  const search = params.toString();
  return search && `?${search}`;
}

/** 設定沒開 R18 時一律只查全年齡，不管網址帶什麼 */
export const effectiveRating = (
  { rating }: Pick<SearchFilters, "rating">,
  showR18: boolean,
) => (showR18 ? rating : ratingGeneral);

/** 組成 API 條件 */
export function toSearchRequest(
  filters: SearchFilters,
  showR18: boolean,
  route: { site?: string; authorId?: string },
): NekomaidListRequest {
  const normalized = normalizeFilters(filters);
  const { site, rating, type, wallpaper, min_width } = normalized;
  return {
    ...conditionsToRequest(normalized),
    type,
    wallpaper,
    min_width,
    ...route,
    sites: route.site ? "" : site,
    rating: effectiveRating({ rating }, showR18),
  };
}
