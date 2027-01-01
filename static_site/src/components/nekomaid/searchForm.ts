import { useEffect, useState } from "react";

import {
  appendConditions,
  conditionsFromParams,
  emptyConditions,
  normalizeConditions,
  type TagConditions,
} from "./search/searchConditions.ts";

export interface NekomaidSearchFormValue extends TagConditions {
  site: string;
  rating: string;
  type: string;
  wallpaper: string;
  minWidth: string;
}

/** 沒有任何條件 */
export const emptySearch: NekomaidSearchFormValue = {
  ...emptyConditions,
  site: "",
  rating: "",
  type: "",
  wallpaper: "",
  minWidth: "",
};

/** 關鍵字與 tag 以外、只有一個值的條件 */
type FilterField = Exclude<keyof NekomaidSearchFormValue, keyof TagConditions>;

// 網址參數的名稱；關鍵字與 tag 見 searchConditions.ts
const paramNames = {
  site: "site",
  rating: "rating",
  type: "type",
  wallpaper: "wallpaper",
  minWidth: "min_width",
} as const;
const paramEntries = Object.entries(paramNames) as [FilterField, string][];

/** 從網址讀出條件；來源站已經在路徑上時，不看 site 參數 */
export function searchValueFromParams(
  params: URLSearchParams,
  routeSite?: string,
): NekomaidSearchFormValue {
  const value = { ...emptySearch, ...conditionsFromParams(params) };
  for (const [field, name] of paramEntries)
    value[field] = params.get(name) ?? "";
  return routeSite ? { ...value, site: "" } : value;
}

/** 條件轉成網址參數，空的不帶 */
export function searchParamsOf(value: NekomaidSearchFormValue, cursor = "") {
  const params = new URLSearchParams();
  appendConditions(params, value);
  for (const [field, name] of paramEntries)
    if (value[field]) params.set(name, value[field]);
  if (cursor) params.set("cursor", cursor);
  return params;
}

/** 篩選條件的選項；搜尋表單與「目前套用的條件」共用 */
export const searchOptions = {
  site: [
    { label: "全部", value: "" },
    { label: "Pixiv", value: "pixiv" },
    { label: "Niconico 靜畫", value: "nico" },
    { label: "TINAMI", value: "tinami" },
  ],
  rating: [
    { label: "不分級", value: "1" },
    { label: "全年齡向", value: "2" },
    { label: "R18", value: "3" },
  ],
  type: [
    { label: "全部", value: "" },
    { label: "插畫", value: "illust" },
    { label: "漫畫", value: "manga" },
    { label: "動圖", value: "ugoira" },
  ],
  wallpaper: [
    { label: "全部", value: "" },
    { label: "16:10", value: "16:10" },
    { label: "16:9", value: "16:9" },
    { label: "4:3", value: "4:3" },
    { label: "手機直式", value: "phone" },
  ],
};

/** 目前套用的篩選條件（不含關鍵字與 tag） */
export function activeFilters(value: NekomaidSearchFormValue) {
  const fields = ["site", "rating", "type", "wallpaper"] as const;
  const filters: { field: FilterField; label: string }[] = fields.flatMap(
    (field) =>
      value[field]
        ? [
            {
              field,
              label:
                searchOptions[field].find((o) => o.value === value[field])
                  ?.label ?? value[field],
            },
          ]
        : [],
  );
  if (value.minWidth)
    filters.push({ field: "minWidth", label: `寬 ${value.minWidth} px 以上` });
  return filters;
}

/** 拿掉一個條件；最小寬度要搭配桌布比例，所以一起拿掉 */
export const removeFilter = (
  value: NekomaidSearchFormValue,
  field: FilterField,
): NekomaidSearchFormValue => ({
  ...value,
  [field]: "",
  ...(field === "wallpaper" && { minWidth: "" }),
});

/** 送出前整理：去掉關鍵字與 tag 前後空白；動圖不支援桌布條件 */
export function normalizeSearch(
  value: NekomaidSearchFormValue,
): NekomaidSearchFormValue {
  const animated = value.type === "ugoira";
  return {
    ...value,
    ...normalizeConditions(value),
    minWidth: animated ? "" : value.minWidth,
    wallpaper: animated ? "" : value.wallpaper,
  };
}

/** 搜尋表單的草稿：網址上的條件變了就同步，按搜尋才送出 */
export function useSearchDraft(value: NekomaidSearchFormValue) {
  // tag 是陣列，每次讀網址都是新的，所以用網址參數判斷條件有沒有變
  const key = searchParamsOf(value).toString();
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(searchValueFromParams(new URLSearchParams(key)));
  }, [key]);

  const update = (next: Partial<NekomaidSearchFormValue>) =>
    setDraft((prev) => ({ ...prev, ...next }));
  return { draft, update };
}
