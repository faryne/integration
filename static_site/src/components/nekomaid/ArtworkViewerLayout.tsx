import type { ReactNode } from "react";
import { Box, Paper } from "@mui/material";

/** 作品頁的外框：看圖區在左、作品資訊在右；放不下時資訊接在圖片下面 */
export function ArtworkViewerLayout({
  children,
  info,
}: {
  children: ReactNode;
  info: ReactNode;
}) {
  return (
    <Paper
      sx={{
        borderRadius: "24px",
        display: "grid",
        gap: 2,
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          lg: "minmax(0, 1fr) 328px",
        },
        p: { xs: 1.5, md: 2 },
      }}
      variant="outlined"
    >
      <Box sx={{ minWidth: 0 }}>{children}</Box>
      <Box sx={{ minWidth: 0, p: 0.5 }}>{info}</Box>
    </Paper>
  );
}
