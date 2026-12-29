import { useState } from "react";
import { Box, Typography } from "@mui/material";
import dayjs from "dayjs";

import { useNekomaidAppRelease } from "@/apis/nekomaid/appRelease.ts";
import preview from "@/assets/nekomaid/tool-app.webp";
import { CustomSnackbar } from "@/components/common/CustomSnackbar.tsx";
import { formatBytes } from "@/helpers/formatBytes.ts";
import { releaseNoteItems } from "@/helpers/nekomaidAppRelease.ts";
import { ToolPanel } from "./ToolPanel.tsx";

const steps = [
  {
    title: "下載並打開 APK",
    description: "下載完成後，從通知或「下載」資料夾打開檔案。",
  },
  {
    title: "允許安裝",
    description:
      "第一次安裝時，手機會問要不要允許這個瀏覽器安裝 App，請選允許。",
  },
  {
    title: "按「安裝」",
    description: "之後有新版本時 App 會提醒，更新不會刪掉收藏。",
  },
];

/** Android App 的下載；版本資訊來自最新的 GitHub Release */
export function AppPanel() {
  const { data: release, isError, isPending } = useNekomaidAppRelease();
  const [errorClosed, setErrorClosed] = useState(false);
  const requirement = [
    release && `版本 ${release.version}`,
    release && formatBytes(release.size),
    release === null && "即將推出",
    "Android 8.0 以上",
  ];

  return (
    <>
      <ToolPanel
        action="下載 APK"
        description="瀏覽作品、全螢幕看漫畫、收藏喜歡的圖。在 Pixiv 按「分享」選抓圖器，就會直接抓圖。"
        href={release?.download_url}
        image={preview}
        imageAlt="App 的探索畫面"
        requirement={
          isPending ? "讀取版本中…" : requirement.filter(Boolean).join(" · ")
        }
        steps={steps}
      >
        {release && (
          <Box sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
            <Typography fontSize={13}>
              {release.version}（
              {dayjs(release.published_at).format("YYYY/MM/DD")}）：
              {releaseNoteItems(release.notes).join("、")}
            </Typography>
            <Typography fontSize={13}>
              APK 的 SHA-256：{release.sha256}
            </Typography>
          </Box>
        )}
      </ToolPanel>
      <CustomSnackbar
        message="讀不到 App 的版本資訊，請稍後再試"
        onClose={() => setErrorClosed(true)}
        open={isError && !errorClosed}
        severity="error"
      />
    </>
  );
}
