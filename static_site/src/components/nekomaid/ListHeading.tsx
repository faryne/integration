import BlockIcon from "@mui/icons-material/Block";
import CloseIcon from "@mui/icons-material/Close";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

import {
  hasConditions,
  searchLimitMessage,
  withTag,
} from "./search/searchConditions.ts";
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
  const { keyword, tags, excludeTags } = value;
  const title =
    [...(keyword ? [`「${keyword}」`] : []), ...tags].join("＋") ||
    (authorName ? `${authorName} 的作品` : "所有作品");
  const removable = (label: string, next: NekomaidSearchFormValue) => ({
    "aria-label": `移除條件：${label}`,
    clickable: true,
    deleteIcon: <CloseIcon />,
    label,
    onClick: () => onSearch(next),
    onDelete: () => onSearch(next),
  });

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
            : !searchLimitMessage(value) && "讀取中"}
        </Typography>
      </Box>
      <Stack
        direction="row"
        sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}
      >
        {follow}
        {tags.map((tag) => (
          <Chip
            key={`include-${tag}`}
            {...removable(tag, withTag(value, tag, "none"))}
            sx={{
              "&&, &&.MuiChip-clickable:hover, &&.Mui-focusVisible": {
                bgcolor: "primary.main",
                color: "primary.contrastText",
              },
              "& .MuiChip-deleteIcon, & .MuiChip-deleteIcon:hover": {
                color: "inherit",
              },
            }}
          />
        ))}
        {excludeTags.map((tag) => (
          <Chip
            icon={<BlockIcon />}
            key={`exclude-${tag}`}
            {...removable(`不含 ${tag}`, withTag(value, tag, "none"))}
            sx={{ borderColor: "text.primary" }}
            variant="outlined"
          />
        ))}
        {filters.map(({ field, label }) => (
          <Chip
            color="primary"
            key={field}
            {...removable(label, removeFilter(value, field))}
          />
        ))}
        {(hasConditions(value) || filters.length > 0) && (
          <Button onClick={() => onSearch(emptySearch)} sx={{ px: 1 }}>
            全部清除
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
