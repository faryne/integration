import CloseIcon from "@mui/icons-material/Close";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

import {
  activeFilters,
  emptySearch,
  type NekomaidSearchFormValue,
  removeFilter,
} from "./searchForm.ts";

/** 電腦版的結果標題：左邊是正在看什麼與筆數，右邊列出套用中的條件，可以單獨拿掉 */
export function ListHeading({
  authorName,
  follow,
  onSearch,
  total,
  value,
}: {
  authorName?: string;
  /** 追蹤畫師或 tag 的按鈕 */
  follow?: ReactNode;
  onSearch: (next: NekomaidSearchFormValue) => void;
  total?: number;
  value: NekomaidSearchFormValue;
}) {
  const filters = activeFilters(value);
  const title = value.tag || (authorName ? `${authorName} 的作品` : "所有作品");

  return (
    <Stack
      direction="row"
      sx={{
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1.5,
        justifyContent: "space-between",
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          component="h1"
          fontWeight={900}
          sx={{ overflowWrap: "anywhere" }}
          variant="h5"
        >
          {title}
        </Typography>
        <Typography color="text.secondary" variant="body2">
          {typeof total === "number"
            ? `共 ${total.toLocaleString()} 筆資料`
            : "讀取中"}
        </Typography>
      </Box>
      <Stack
        direction="row"
        sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}
      >
        {follow}
        {filters.map(({ field, label }) => (
          <Chip
            aria-label={`移除條件：${label}`}
            clickable
            color="primary"
            deleteIcon={<CloseIcon />}
            key={field}
            label={label}
            onClick={() => onSearch(removeFilter(value, field))}
            onDelete={() => onSearch(removeFilter(value, field))}
          />
        ))}
        {(value.tag || filters.length > 0) && (
          <Button onClick={() => onSearch(emptySearch)} sx={{ px: 1 }}>
            清除條件
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
