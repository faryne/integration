import { ChipRadioGroup } from "./ChipRadioGroup.tsx";
import { type NekomaidSearchFormValue, searchOptions } from "./searchForm.ts";
import { WallpaperFields } from "./WallpaperFields.tsx";

/** 關鍵字與 tag 以外的搜尋條件；電腦版 header 的篩選面板與 faryne.dev/nekomaid 的側邊欄共用 */
export function SearchFilterFields({
  draft,
  onChange,
}: {
  draft: NekomaidSearchFormValue;
  onChange: (next: Partial<NekomaidSearchFormValue>) => void;
}) {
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
      <WallpaperFields draft={draft} onChange={onChange} />
    </>
  );
}
