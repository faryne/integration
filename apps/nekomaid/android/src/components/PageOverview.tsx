import CloseIcon from "@mui/icons-material/Close";
import { Box, IconButton, Stack, Typography } from "@mui/material";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import { PageThumb } from "@app/components/PageThumb.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import { stageColor } from "@app/theme.ts";

/** 頁面總覽：一次列出所有頁，點了跳過去 */
export function PageOverview({
  photos,
  index,
  seen,
  onSelect,
  onClose,
}: {
  photos: NekomaidPhoto[];
  index: number;
  seen: ReadonlySet<number>;
  onSelect: (index: number) => void;
  onClose: () => void;
}) {
  useBackHandler(true, onClose);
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
            page={page}
            url={seen.has(page) ? photo.url : undefined}
          />
        ))}
      </Box>
    </Box>
  );
}
