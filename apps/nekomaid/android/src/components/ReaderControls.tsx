import CloseIcon from "@mui/icons-material/Close";
import GridViewIcon from "@mui/icons-material/GridView";
import { Box, Button, Stack, Typography } from "@mui/material";
import { type ReactNode, useEffect, useRef } from "react";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import { PageThumb } from "@app/components/PageThumb.tsx";
import { StageButton } from "@app/components/StageButton.tsx";
import {
  type ReadingMode,
  updateSettings,
  useSettings,
} from "@app/lib/settings.ts";

const barSx = {
  bgcolor: "rgba(23, 17, 14, 0.82)",
  color: "#fff",
  left: 0,
  position: "fixed",
  right: 0,
  zIndex: 2,
} as const;

/** 全螢幕上方：關閉、標題、頁面總覽 */
export function ReaderTopBar({
  title,
  authorName,
  onClose,
  onOverview,
}: {
  title: string;
  authorName: string;
  onClose: () => void;
  /** 只有一張或動圖時不傳，就不顯示總覽 */
  onOverview?: () => void;
}) {
  return (
    <Stack
      alignItems="center"
      direction="row"
      spacing={1}
      sx={{ ...barSx, pb: 1, pt: "calc(8px + var(--safe-top))", px: 1, top: 0 }}
    >
      <StageButton label="關閉" onClick={onClose}>
        <CloseIcon />
      </StageButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="h1" fontSize={16} fontWeight={700} noWrap>
          {title}
        </Typography>
        <Typography fontSize={12} noWrap sx={{ opacity: 0.8 }}>
          {authorName}
        </Typography>
      </Box>
      {onOverview && (
        <StageButton label="頁面總覽" onClick={onOverview}>
          <GridViewIcon />
        </StageButton>
      )}
    </Stack>
  );
}

export function ReaderBottomBar({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        ...barSx,
        bottom: 0,
        p: 1.5,
        pb: "calc(12px + var(--safe-bottom))",
      }}
    >
      {children}
    </Box>
  );
}

const modes: { label: string; value: ReadingMode }[] = [
  { label: "左右翻頁", value: "horizontal" },
  { label: "直向捲動", value: "vertical" },
];

/** 多張圖的下方控制：頁面縮圖列、張數、閱讀方向（會記到設定） */
export function PageControls({
  photos,
  index,
  seen,
  onSelect,
}: {
  photos: NekomaidPhoto[];
  index: number;
  seen: ReadonlySet<number>;
  onSelect: (index: number) => void;
}) {
  const { readingMode } = useSettings();
  const stripRef = useRef<HTMLDivElement>(null);

  // 目前這張保持在縮圖列中間
  useEffect(() => {
    const strip = stripRef.current;
    const item = strip?.children[index] as HTMLElement | undefined;
    if (strip && item)
      strip.scrollTo({
        left: item.offsetLeft - (strip.clientWidth - item.clientWidth) / 2,
      });
  }, [index]);

  return (
    <Stack spacing={1.5}>
      <Box
        className="hide-scrollbar"
        ref={stripRef}
        sx={{
          display: "flex",
          gap: 1,
          overflowX: "auto",
          p: 0.25,
          position: "relative",
        }}
      >
        {photos.map((photo, page) => (
          <Box key={page} sx={{ flex: "none", width: 44 }}>
            <PageThumb
              active={page === index}
              onClick={() => onSelect(page)}
              page={page}
              url={seen.has(page) ? photo.url : undefined}
            />
          </Box>
        ))}
      </Box>
      <Stack alignItems="center" direction="row" spacing={1}>
        <Typography fontSize={14} fontWeight={700} sx={{ flex: 1 }}>
          {index + 1} / {photos.length}
        </Typography>
        {modes.map(({ label, value }) => (
          <Button
            aria-pressed={readingMode === value}
            color={readingMode === value ? "secondary" : "inherit"}
            key={value}
            onClick={() => updateSettings({ readingMode: value })}
            size="small"
            variant={readingMode === value ? "contained" : "outlined"}
          >
            {label}
          </Button>
        ))}
      </Stack>
    </Stack>
  );
}
