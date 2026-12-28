import { Autocomplete, TextField } from "@mui/material";

import { useNekomaidTagSuggest } from "@/apis/nekomaid/search.ts";
import { renderCountOption } from "@/components/common/option_count.tsx";
import { useDebouncedValue } from "@/helpers/useDebouncedValue.ts";

// 選項已經由後端篩過
const keepOptions = (options: string[]) => options;

/** 標籤輸入框：打字時列出站上有的標籤與作品數，也可以填清單外的字 */
export function TagField({
  value,
  rating,
  onChange,
}: {
  value: string;
  /** 只列出這個分級的作品用到的標籤 */
  rating: string;
  onChange: (value: string) => void;
}) {
  const query = useDebouncedValue(value.trim(), 300);
  const suggest = useNekomaidTagSuggest(query, rating);
  // 舊版後端沒有這支 API，會回搜尋結果（不是陣列）
  const options = Array.isArray(suggest.data) ? suggest.data : [];
  const counts = new Map(options.map((option) => [option.value, option.count]));

  return (
    <Autocomplete
      filterOptions={keepOptions}
      freeSolo
      inputValue={value}
      onInputChange={(_event, next, reason) =>
        // reset 是元件自己依 value 重設文字，只有選了選項時才需要
        reason !== "reset" && onChange(next)
      }
      onChange={(_event, next) => onChange(next ?? "")}
      options={options.map((option) => option.value)}
      renderInput={(params) => (
        <TextField
          {...params}
          label="標籤"
          slotProps={{
            htmlInput: { ...params.inputProps, enterKeyHint: "search" },
          }}
        />
      )}
      renderOption={renderCountOption(counts, "件")}
      value={value}
    />
  );
}
