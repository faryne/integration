import { Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";

import { BottomSheet } from "@app/components/BottomSheet.tsx";
import { PillChip } from "@app/components/PillChip.tsx";
import {
  minWidthOptions,
  normalizeFilters,
  type SearchFilters,
  supportsWallpaper,
  wallpaperOptions,
} from "@app/lib/searchFilters.ts";

function OptionGroup({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Box aria-label={label} role="group">
      <Typography fontWeight={700} sx={{ mb: 1 }} variant="body2">
        {label}
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {options.map((option) => (
          <PillChip
            disabled={disabled}
            key={option.value}
            label={option.label}
            onClick={() => onChange(option.value)}
            selected={option.value === value}
          />
        ))}
      </Stack>
    </Box>
  );
}

interface FilterFormProps {
  filters: SearchFilters;
  onApply: (next: SearchFilters) => void;
}

function FilterForm({ filters, onApply }: FilterFormProps) {
  const [draft, setDraft] = useState(filters);
  const patch = (next: Partial<SearchFilters>) =>
    setDraft((prev) => normalizeFilters({ ...prev, ...next }));
  return (
    <Stack spacing={2.5} sx={{ pt: 1 }}>
      <OptionGroup
        disabled={!supportsWallpaper(draft)}
        label="桌布比例"
        onChange={(wallpaper) => patch({ wallpaper })}
        options={wallpaperOptions}
        value={draft.wallpaper}
      />
      <OptionGroup
        disabled={!draft.wallpaper}
        label="最小寬度（要先選桌布比例）"
        onChange={(min_width) => patch({ min_width })}
        options={minWidthOptions(draft.wallpaper)}
        value={draft.min_width}
      />
      <Stack direction="row" spacing={1.25}>
        <Button
          onClick={() => patch({ wallpaper: "", min_width: "" })}
          sx={{ flex: "none" }}
          variant="outlined"
        >
          清除篩選
        </Button>
        <Button fullWidth onClick={() => onApply(draft)} variant="contained">
          套用
        </Button>
      </Stack>
    </Stack>
  );
}

/** 「篩選」：分級、來源、型態與 tag 以外的條件，按套用才生效 */
export function FilterSheet({
  open,
  onClose,
  ...form
}: FilterFormProps & { open: boolean; onClose: () => void }) {
  return (
    <BottomSheet
      description={
        supportsWallpaper(form.filters)
          ? "找適合當桌布的作品。"
          : "動圖不支援桌布條件。"
      }
      onClose={onClose}
      open={open}
      title="篩選"
    >
      {/* 關閉後會卸載內容，下次打開就用目前的條件重新填 */}
      <FilterForm {...form} />
    </BottomSheet>
  );
}
