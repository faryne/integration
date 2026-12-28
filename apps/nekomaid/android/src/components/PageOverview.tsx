import CloseIcon from "@mui/icons-material/Close";
import { Box, IconButton, Stack, Typography } from "@mui/material";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import { PageThumb } from "@app/components/PageThumb.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import { useSequentialLoad } from "@app/lib/useSequentialLoad.ts";
import { stageColor } from "@app/theme.ts";

/** 頁面總覽：列出所有頁並依序載入圖片，點了跳過去；作品頁與全螢幕共用 */
export function PageOverview({
  photos,
  index,
  onSelect,
  onClose,
  onImageError,
}: {
  photos: NekomaidPhoto[];
  index: number;
  onSelect: (index: number) => void;
  onClose: () => void;
  onImageError: () => void;
}) {
  useBackHandler(true, onClose);
  const { statusOf, settle } = useSequentialLoad(photos.map(({ url }) => url));
  return (
    <Box
      aria-label="頁面總覽"
      role="dialog"
      sx={{
        bgcolor: stageColor,
        color: "#fff",
        inset: 0,
        overflowY: "auto",
        pb: "calc(16px + var(--safe-bottom))",
        position: "fixed",
        pt: "var(--safe-top)",
        zIndex: 3,
      }}
    >
      <Stack
        alignItems="center"
        direction="row"
        justifyContent="space-between"
        sx={{ pl: 2, pr: 1, py: 1 }}
      >
        <Typography component="h2" fontWeight={900}>
          共 {photos.length} 張
        </Typography>
        <IconButton aria-label="關閉" color="inherit" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </Stack>
      <Box
        sx={{
          display: "grid",
          gap: 1.25,
          gridTemplateColumns: "repeat(4, 1fr)",
          px: 2,
        }}
      >
        {photos.map((photo, page) => (
          <PageThumb
            active={page === index}
            key={page}
            onClick={() => onSelect(page)}
            onSettle={(result) => {
              settle(photo.url, result);
              if (result === "failed") onImageError();
            }}
            page={page}
            status={statusOf(photo.url)}
            url={photo.url}
          />
        ))}
      </Box>
    </Box>
  );
}
