import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import GridViewIcon from "@mui/icons-material/GridView";
import { Box, Button, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

import { StageButton } from "@app/components/StageButton.tsx";
import {
  readingModeOptions,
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

/** 全螢幕上方：關閉、標題、頁面總覽、存這一張 */
export function ReaderTopBar({
  title,
  authorName,
  onClose,
  onOverview,
  onSave,
  saving,
}: {
  title: string;
  authorName: string;
  onClose: () => void;
  /** 只有一張或動圖時不傳，就不顯示總覽 */
  onOverview?: () => void;
  onSave: () => void;
  saving: boolean;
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
      <StageButton disabled={saving} label="存這一張" onClick={onSave}>
        <DownloadIcon />
      </StageButton>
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

/** 多張圖的下方控制：張數、閱讀方向（會記到設定） */
export function PageControls({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const { readingMode } = useSettings();
  return (
    <Stack alignItems="center" direction="row" spacing={1}>
      <Typography fontSize={14} fontWeight={700} sx={{ flex: 1 }}>
        {index + 1} / {total}
      </Typography>
      {readingModeOptions.map(({ label, value }) => (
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
  );
}
