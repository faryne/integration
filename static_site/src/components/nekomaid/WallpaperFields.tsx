import { TextField } from "@mui/material";

import { ChipRadioGroup } from "./ChipRadioGroup.tsx";
import { type NekomaidSearchFormValue, searchOptions } from "./searchForm.ts";

/** 桌布比例與最小寬度；動圖不支援 */
export function WallpaperFields({
  draft,
  onChange,
}: {
  draft: NekomaidSearchFormValue;
  onChange: (next: Partial<NekomaidSearchFormValue>) => void;
}) {
  const isAnimatedSearch = draft.type === "ugoira";

  return (
    <>
      <ChipRadioGroup
        disabled={isAnimatedSearch}
        label="桌布比例"
        value={isAnimatedSearch ? "" : draft.wallpaper}
        options={searchOptions.wallpaper}
        onChange={(wallpaper) => onChange({ wallpaper })}
      />
      <TextField
        disabled={isAnimatedSearch}
        label="最小寬度"
        type="number"
        value={isAnimatedSearch ? "" : draft.minWidth}
        slotProps={{ htmlInput: { min: 0, step: 1 } }}
        helperText={
          isAnimatedSearch
            ? "動圖搜尋不支援桌布尺寸條件。"
            : "搭配桌布比例篩選，單位 px。"
        }
        onChange={(event) =>
          onChange({ minWidth: event.target.value.replace(/[^\d]/g, "") })
        }
      />
    </>
  );
}
