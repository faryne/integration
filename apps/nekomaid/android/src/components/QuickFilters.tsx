import { Divider, Stack } from "@mui/material";

import { PillChip } from "@app/components/PillChip.tsx";
import { useSettings } from "@app/lib/settings.ts";
import {
  ratingOptions,
  type SearchFilters,
  siteOptions,
  typeOptions,
} from "@app/lib/searchFilters.ts";

// 首頁上方的常用條件：直接取用篩選選項。只有分級保留「全部」，沒選時才看得出 R18 也在裡面；
// 型態與來源去掉代表「全部」的空值
const quickOptions = (
  field: "rating" | "type" | "site",
  options: { label: string; value: string }[],
) => options.map((option) => ({ ...option, field }));
const withoutAll = (options: { label: string; value: string }[]) =>
  options.filter((option) => option.value);
const ratingQuickOptions = quickOptions("rating", ratingOptions);
const typeQuickOptions = quickOptions("type", withoutAll(typeOptions));
const siteQuickOptions = quickOptions("site", withoutAll(siteOptions));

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
  const otherOptions = [
    ...typeQuickOptions,
    ...(fixedSite ? [] : siteQuickOptions),
  ];
  const renderChip = ({
    field,
    label,
    value,
  }: (typeof ratingQuickOptions)[number]) => {
    const selected = filters[field] === value;
    return (
      <PillChip
        key={`${field}-${value}`}
        label={label}
        onClick={() => {
          // 「全部」已選取時沒有東西可以取消
          if (selected && !value) return;
          onChange({ ...filters, [field]: selected ? "" : value });
        }}
        selected={selected}
      />
    );
  };
  return (
    <Stack
      className="hide-scrollbar"
      direction="row"
      spacing={1}
      sx={{ overflowX: "auto", px: 1.5 }}
    >
      {showR18 && (
        <>
          {ratingQuickOptions.map(renderChip)}
          {/* 隔開分級與其他條件，「全部」才不會被當成所有條件 */}
          <Divider flexItem orientation="vertical" sx={{ my: 1 }} />
        </>
      )}
      {otherOptions.map(renderChip)}
    </Stack>
  );
}
