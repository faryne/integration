import { Box, Button, Stack, Typography } from "@mui/material";
import { useLocation } from "react-router-dom";

import { releaseNoteItems } from "@/helpers/nekomaidAppRelease.ts";
import { BottomSheet } from "@app/components/BottomSheet.tsx";
import { dismissUpdate, useUpdate } from "@app/lib/update.ts";

/** 有新版本時的提示；只在探索頁出現，不打斷看圖和分享抓圖 */
export function UpdateSheet() {
  const { release, prompt } = useUpdate();
  const { pathname } = useLocation();
  if (!release) return null;

  return (
    <BottomSheet
      description={`目前是 ${__APP_VERSION__}`}
      onClose={dismissUpdate}
      open={prompt && pathname === "/"}
      title={`有新版本 ${release.version}`}
    >
      <Box
        component="ul"
        sx={{ fontSize: 15, lineHeight: 1.7, m: 0, overflowY: "auto", pl: 2.5 }}
      >
        {releaseNoteItems(release.notes).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </Box>
      <Typography
        color="text.secondary"
        fontSize={13}
        lineHeight={1.6}
        sx={{ py: 1.75 }}
      >
        會用瀏覽器下載，下載完打開檔案就能更新。收藏和設定都會保留。
      </Typography>
      <Stack direction="row" spacing={1.25}>
        <Button onClick={dismissUpdate} variant="outlined">
          之後再說
        </Button>
        <Button
          href={release.download_url}
          onClick={dismissUpdate}
          rel="noreferrer"
          sx={{ flex: 1 }}
          target="_blank"
          variant="contained"
        >
          下載更新
        </Button>
      </Stack>
    </BottomSheet>
  );
}
