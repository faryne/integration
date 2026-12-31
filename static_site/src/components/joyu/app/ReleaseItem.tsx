import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import dayjs from "dayjs";

import { ApkChecksum } from "@/components/common/ApkChecksum.tsx";
import { releaseNoteItems } from "@/helpers/appRelease.ts";
import { formatBytes } from "@/helpers/formatBytes.ts";
import type { AppRelease } from "@/types/appRelease.ts";

/** 版本紀錄的一版：桌機左邊是版本與日期、右邊是更新內容，手機上下排 */
export function ReleaseItem({
  release,
  latest,
}: {
  release: AppRelease;
  latest: boolean;
}) {
  return (
    <Box
      component="article"
      sx={{
        borderTop: 1,
        borderColor: "divider",
        display: "grid",
        gap: { xs: 1.5, md: 4 },
        gridTemplateColumns: { xs: "1fr", md: "200px minmax(0, 1fr)" },
        py: 3,
      }}
    >
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Typography component="h3" sx={{ fontSize: 22, fontWeight: 800 }}>
            {release.version}
          </Typography>
          {latest && <Chip color="primary" label="最新" size="small" />}
        </Stack>
        <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
          {dayjs(release.published_at).format("YYYY/MM/DD")}
        </Typography>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          component="ul"
          sx={{
            lineHeight: 1.8,
            m: 0,
            mb: 1.5,
            overflowWrap: "anywhere",
            pl: 2.5,
          }}
        >
          {releaseNoteItems(release.notes).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </Typography>
        <Button href={release.download_url} size="small" variant="outlined">
          下載 {release.version}（{formatBytes(release.size)}）
        </Button>
        {/* 只有最新版會有人重新核對，舊版不佔版面 */}
        {latest && (
          <Box sx={{ mt: 2 }}>
            <ApkChecksum sha256={release.sha256} />
          </Box>
        )}
      </Box>
    </Box>
  );
}
