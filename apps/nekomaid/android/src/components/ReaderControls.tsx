import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import GridViewIcon from "@mui/icons-material/GridView";
import { Box, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import { StageButton } from "@app/components/StageButton.tsx";
import { photoInfo } from "@app/lib/photo.ts";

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

/** 圖片下方：目前第幾張（多張才有）與這張的尺寸、檔案大小、格式。閱讀方向統一在「設定」改 */
export function PageCaption({
  photo,
  index,
  total,
}: {
  photo: NekomaidPhoto;
  index: number;
  total: number;
}) {
  const { dimensions, fileSize, format } = photoInfo(photo);
  const info = [dimensions && `${dimensions} px`, fileSize, format];
  return (
    <>
      {total > 1 && (
        <Typography align="center" fontSize={14} fontWeight={700}>
          {index + 1} / {total}
        </Typography>
      )}
      <Typography align="center" fontSize={13} sx={{ opacity: 0.8 }}>
        {info.filter(Boolean).join(" · ")}
      </Typography>
    </>
  );
}
