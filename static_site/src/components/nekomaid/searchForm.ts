import { useEffect, useState } from "react";

export interface NekomaidSearchFormValue {
  site: string;
  tag: string;
  rating: string;
  type: string;
  wallpaper: string;
  minWidth: string;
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

/** 目前套用的篩選條件（不含 tag）；手機版收合時顯示項數與名稱 */
export function activeFilterLabels(value: NekomaidSearchFormValue) {
  const fields = ["site", "rating", "type", "wallpaper"] as const;
  const labels = fields.flatMap((field) =>
    value[field]
      ? [
          searchOptions[field].find((o) => o.value === value[field])?.label ??
            value[field],
        ]
      : [],
  );
  if (value.minWidth) labels.push(`寬 ${value.minWidth} px 以上`);
  return labels;
}

/** 送出前整理：去掉 tag 前後空白；動圖不支援桌布條件 */
export function normalizeSearch(
  value: NekomaidSearchFormValue,
): NekomaidSearchFormValue {
  const animated = value.type === "ugoira";
  return {
    ...value,
    minWidth: animated ? "" : value.minWidth,
    tag: value.tag.trim(),
    wallpaper: animated ? "" : value.wallpaper,
  };
}

/** 搜尋表單的草稿：網址上的條件變了就同步，按搜尋才送出 */
export function useSearchDraft(value: NekomaidSearchFormValue) {
  const { site, tag, rating, type, wallpaper, minWidth } = value;
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft({ site, tag, rating, type, wallpaper, minWidth });
  }, [minWidth, rating, site, tag, type, wallpaper]);

  const update = (next: Partial<NekomaidSearchFormValue>) =>
    setDraft((prev) => ({ ...prev, ...next }));
  return { draft, update };
}
