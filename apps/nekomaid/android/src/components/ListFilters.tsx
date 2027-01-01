import { useState } from "react";

import {
  type FilterMenu,
  FilterMenus,
  type OpenMenu,
} from "@/components/nekomaid/search/FilterMenus.tsx";
import { hasConditions } from "@/components/nekomaid/search/searchConditions.ts";
import { TagSheet } from "@/components/nekomaid/search/TagSheet.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import {
  effectiveRating,
  ratingOptions,
  type SearchFilters,
  siteOptions,
  typeOptions,
} from "@app/lib/searchFilters.ts";
import { useSettings } from "@app/lib/settings.ts";

type MenuField = "rating" | "site" | "type";

/** 搜尋框下面的一排選單：分級、來源、型態選了就生效，tag 在面板裡按套用 */
export function ListFilters({
  filters,
  fixedSite,
  relatedTags,
  onChange,
}: {
  filters: SearchFilters;
  /** 畫師頁的來源站固定，不顯示來源 */
  fixedSite: boolean;
  relatedTags: string[];
  onChange: (next: SearchFilters) => void;
}) {
  const { showR18 } = useSettings();
  const [open, setOpen] = useState<OpenMenu<MenuField>>(null);
  const close = () => setOpen(null);
  useBackHandler(open !== null, close);

  const menu = (
    field: MenuField,
    label: string,
    options: FilterMenu<MenuField>["options"],
  ) => ({ field, label, options, value: filters[field] });
  const menus = [
    // 設定沒開 R18 時一律只查全年齡，不顯示分級
    ...(showR18 ? [menu("rating", "分級", ratingOptions)] : []),
    ...(fixedSite ? [] : [menu("site", "來源", siteOptions)]),
    menu("type", "型態", typeOptions),
  ];

  return (
    <>
      <FilterMenus
        gutter={1.5}
        menus={menus}
        onOpen={setOpen}
        onSelect={(field, value) => onChange({ ...filters, [field]: value })}
        open={open}
        tagCount={filters.tags.length + filters.excludeTags.length}
      />
      <TagSheet
        onApply={(next) => {
          close();
          onChange({ ...filters, ...next });
        }}
        onClose={close}
        open={open === "tag"}
        rating={effectiveRating(filters, showR18)}
        relatedLabel={
          hasConditions(filters) || fixedSite ? "相關 tag" : "熱門 tag"
        }
        relatedTags={relatedTags}
        value={filters}
      />
    </>
  );
}
