import { TextField } from "@mui/material";
import { ChipRadioGroup } from "./ChipRadioGroup.tsx";
import { type NekomaidSearchFormValue, searchOptions } from "./searchForm.ts";

/** tag 以外的搜尋條件；電腦版側邊欄與手機版的收合面板共用 */
export function SearchFilterFields({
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
        label="來源"
        value={draft.site}
        options={searchOptions.site}
        onChange={(site) => onChange({ site })}
      />
      <ChipRadioGroup
        label="分級"
        value={draft.rating}
        options={searchOptions.rating}
        onChange={(rating) => onChange({ rating })}
      />
      <ChipRadioGroup
        label="作品型態"
        value={draft.type}
        options={searchOptions.type}
        onChange={(type) =>
          onChange(
            type === "ugoira"
              ? { type, minWidth: "", wallpaper: "" }
              : { type },
          )
        }
      />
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
