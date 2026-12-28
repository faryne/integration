import { Stack } from "@mui/material";

import { PillChip } from "@app/components/PillChip.tsx";
import { useSettings } from "@app/lib/settings.ts";
import {
  ratingOptions,
  type SearchFilters,
  siteOptions,
  typeOptions,
} from "@app/lib/searchFilters.ts";

// 首頁上方的常用條件：直接取用篩選選項，去掉代表「全部」的空值
const quickOptions = (
  field: "rating" | "type" | "site",
  options: { label: string; value: string }[],
) =>
  options
    .filter((option) => option.value)
    .map((option) => ({ ...option, field }));
const ratingQuickOptions = quickOptions("rating", ratingOptions);
const typeQuickOptions = quickOptions("type", typeOptions);
const siteQuickOptions = quickOptions("site", siteOptions);

/** 一列可橫向捲動的常用條件；再按一次取消 */
export function QuickFilters({
  filters,
  fixedSite,
  onChange,
}: {
  filters: SearchFilters;
  /** 畫師頁的來源站固定，不顯示來源選項 */
  fixedSite: boolean;
  onChange: (next: SearchFilters) => void;
}) {
  const { showR18 } = useSettings();
  const options = [
    ...(showR18 ? ratingQuickOptions : []),
    ...typeQuickOptions,
    ...(fixedSite ? [] : siteQuickOptions),
  ];
  return (
    <Stack
      className="hide-scrollbar"
      direction="row"
      spacing={1}
      sx={{ overflowX: "auto", px: 1.5 }}
    >
      {options.map(({ field, label, value }) => {
        const selected = filters[field] === value;
        return (
          <PillChip
            key={`${field}-${value}`}
            label={label}
            onClick={() =>
              onChange({ ...filters, [field]: selected ? "" : value })
            }
            selected={selected}
          />
        );
      })}
    </Stack>
  );
}
