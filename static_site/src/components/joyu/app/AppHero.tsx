import { Box, Button, Stack, Typography } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";

import { joyuInk } from "@/components/joyu/joyuTheme.ts";
import { formatBytes } from "@/helpers/formatBytes.ts";
import type { AppRelease } from "@/types/appRelease.ts";

/** 版本發布頁最上面的介紹與最新版下載；release 沒有時按鈕不能按，status 說明原因 */
export function AppHero({
  release,
  status,
}: {
  release?: AppRelease;
  status: string;
}) {
  return (
    <Box
      sx={{
        background: joyuInk.hero,
        borderRadius: 3,
        color: joyuInk.text,
        p: { xs: 3, md: 5 },
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={{ xs: 2.5, sm: 4 }}
        sx={{ alignItems: { sm: "center" } }}
      >
        <Box
          alt=""
          component="img"
          height={112}
          src="/joyu-icon-256.png"
          sx={{ borderRadius: 5, flexShrink: 0 }}
          width={112}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="h1"
            sx={{ fontSize: { xs: 24, md: 30 }, fontWeight: 800 }}
          >
            joyu Android 版
          </Typography>
          <Typography
            sx={{ color: joyuInk.textMuted, lineHeight: 1.8, mt: 0.5 }}
          >
            用滑的找配菜、逛 DVD 片架、整理片單。追蹤和片單跟網站同步。
          </Typography>
          <Stack
            direction="row"
            sx={{ alignItems: "center", flexWrap: "wrap", gap: 2, mt: 2.5 }}
          >
            <Button
              disabled={!release}
              href={release?.download_url ?? ""}
              size="large"
              startIcon={<DownloadIcon />}
              sx={{
                bgcolor: joyuInk.accent,
                color: joyuInk.deep,
                fontWeight: 700,
                "&:hover": { bgcolor: "#ff7da2" },
                "&.Mui-disabled": {
                  bgcolor: joyuInk.line,
                  color: joyuInk.textMuted,
                },
              }}
              variant="contained"
            >
              下載 APK
            </Button>
            <Typography sx={{ color: joyuInk.textMuted, fontSize: 14 }}>
              {[
                release
                  ? `版本 ${release.version} · ${formatBytes(release.size)}`
                  : status,
                "Android 8.0 以上",
              ].join(" · ")}
            </Typography>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}
