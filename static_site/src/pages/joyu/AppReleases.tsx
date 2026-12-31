import { Box, Skeleton, Stack, Typography } from "@mui/material";

import { useJoyuAppReleases } from "@/apis/av/joyu_app.ts";
import { AppHero } from "@/components/joyu/app/AppHero.tsx";
import { InstallSteps } from "@/components/joyu/app/InstallSteps.tsx";
import { ReleaseItem } from "@/components/joyu/app/ReleaseItem.tsx";
import { ErrorSnack } from "@/components/joyu/home/ErrorSnack.tsx";
import { useTitle } from "@/helpers/title.tsx";

const headingSx = { fontSize: 18, fontWeight: 800, mb: 2 };

/** joyu Android 版的版本發布頁（/app）：下載最新版、安裝步驟、每一版的更新內容 */
export function JoyuAppReleases() {
  useTitle("Android App", {
    description: "下載 joyu Android 版，查看每一版的更新內容。",
  });
  const { data: releases, isError, isPending } = useJoyuAppReleases();
  const status = isPending
    ? "讀取版本中…"
    : isError
      ? "讀不到版本"
      : "即將推出";

  return (
    <Stack
      spacing={5}
      sx={{ maxWidth: 980, mx: "auto", textAlign: "left", width: "100%" }}
    >
      <AppHero release={releases?.[0]} status={status} />
      <Box component="section">
        <Typography component="h2" sx={headingSx}>
          怎麼安裝
        </Typography>
        <InstallSteps />
      </Box>
      <Box component="section">
        <Typography component="h2" sx={headingSx}>
          版本紀錄
        </Typography>
        {isPending && <Skeleton height={160} variant="rounded" />}
        {releases?.map((release, i) => (
          <ReleaseItem
            key={release.version}
            latest={i === 0}
            release={release}
          />
        ))}
        {!isPending && !releases?.length && (
          <Typography color="text.secondary">
            {isError ? "請稍後重新整理頁面。" : "第一個正式版還沒發佈。"}
          </Typography>
        )}
      </Box>
      <ErrorSnack message="版本資訊讀取失敗，請稍後再試" open={isError} />
    </Stack>
  );
}
