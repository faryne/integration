import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  Button,
  Drawer,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { type FormEvent, useState } from "react";

import { PillChip } from "@app/components/PillChip.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import { useSettings } from "@app/lib/settings.ts";
import {
  emptyFilters,
  minWidthOptions,
  normalizeFilters,
  ratingOptions,
  type SearchFilters,
  siteOptions,
  supportsWallpaper,
  typeOptions,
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

function SearchForm({
  filters,
  fixedSite,
  onSearch,
  onClose,
}: {
  filters: SearchFilters;
  fixedSite: boolean;
  onSearch: (next: SearchFilters) => void;
  onClose: () => void;
}) {
  const { showR18 } = useSettings();
  const [draft, setDraft] = useState(filters);
  const patch = (next: Partial<SearchFilters>) =>
    setDraft((prev) => normalizeFilters({ ...prev, ...next }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(draft);
  };

  return (
    <Box
      component="form"
      onSubmit={submit}
      sx={{ display: "flex", flexDirection: "column", minHeight: 0 }}
    >
      <Stack
        alignItems="center"
        direction="row"
        justifyContent="space-between"
        sx={{ pl: 2.5, pr: 1, pt: 1.5 }}
      >
        <Typography component="h2" fontWeight={900} variant="h6">
          搜尋條件
        </Typography>
        <IconButton aria-label="關閉" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </Stack>
      <Stack spacing={2.5} sx={{ overflowY: "auto", px: 2.5, py: 1.5 }}>
        <TextField
          label="標籤"
          // 不用 patch：正規化會去掉前後空白，打字途中會打不出空格
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, tag: event.target.value }))
          }
          slotProps={{ htmlInput: { enterKeyHint: "search" } }}
          value={draft.tag}
        />
        {!fixedSite && (
          <OptionGroup
            label="來源"
            onChange={(site) => patch({ site })}
            options={siteOptions}
            value={draft.site}
          />
        )}
        {/* 設定沒開 R18 時一律只查全年齡，不顯示分級 */}
        {showR18 && (
          <OptionGroup
            label="分級"
            onChange={(rating) => patch({ rating })}
            options={ratingOptions}
            value={draft.rating}
          />
        )}
        <OptionGroup
          label="作品型態"
          onChange={(type) => patch({ type })}
          options={typeOptions}
          value={draft.type}
        />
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
          options={minWidthOptions}
          value={draft.min_width}
        />
      </Stack>
      <Stack
        direction="row"
        spacing={1.25}
        sx={{ p: 2, pb: "calc(16px + var(--safe-bottom))" }}
      >
        <Button onClick={() => setDraft(emptyFilters)} variant="outlined">
          清除
        </Button>
        <Button fullWidth type="submit" variant="contained">
          搜尋
        </Button>
      </Stack>
    </Box>
  );
}

/** 從底部拉出的搜尋與篩選 */
export function SearchSheet({
  open,
  onClose,
  ...form
}: {
  open: boolean;
  filters: SearchFilters;
  /** 畫師頁的來源站固定，不能改 */
  fixedSite: boolean;
  onSearch: (next: SearchFilters) => void;
  onClose: () => void;
}) {
  useBackHandler(open, onClose);
  return (
    <Drawer
      anchor="bottom"
      onClose={onClose}
      open={open}
      slotProps={{
        paper: {
          sx: {
            bgcolor: "background.default",
            borderRadius: "28px 28px 0 0",
            maxHeight: "88dvh",
          },
        },
      }}
    >
      {/* Drawer 關閉後會卸載內容，下次打開就用目前的條件重新填 */}
      <SearchForm {...form} onClose={onClose} />
    </Drawer>
  );
}
