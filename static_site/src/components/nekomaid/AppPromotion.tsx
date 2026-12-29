import {
  Box,
  Button,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import appQr from "@/assets/nekomaid/app-qr.svg";
import { nekomaidSurface } from "@/components/nekomaid/nekomaidTheme.ts";
import { MASCOT_ASSET_CDN_BASE } from "@/helpers/mascotAssets.ts";
import { nekomaidToolsPath } from "@/helpers/nekomaid.ts";
import {
  dismissAppBanner,
  isAppBannerDismissed,
} from "@/helpers/nekomaidAppBanner.ts";

/** 電腦版側邊欄：掃 QR code（neko.maid.tw/tools/app）下載 App，或在電腦安裝 userscript */
export function AppPromotionCard() {
  return (
    <Paper
      sx={{ bgcolor: nekomaidSurface.soft, borderRadius: 2, p: 2.5 }}
      variant="outlined"
    >
      <Stack spacing={2}>
        <Box>
          <Typography fontWeight={900} variant="h6">
            手機也能抓圖
          </Typography>
          <Typography color="text.secondary" variant="body2">
            在 Pixiv 按「分享」選抓圖器就會抓圖，還能收藏作品、全螢幕看漫畫。
          </Typography>
        </Box>
        <Stack alignItems="center" direction="row" spacing={1.75}>
          <Box
            alt="下載 Android App 的 QR code"
            component="img"
            src={appQr}
            sx={{
              borderRadius: "14px",
              flexShrink: 0,
              height: 112,
              width: 112,
            }}
          />
          <Box>
            <Typography fontWeight={700} variant="body2">
              用手機掃描，下載 App
            </Typography>
            <Typography color="text.secondary" variant="body2">
              Android 8.0 以上
            </Typography>
          </Box>
        </Stack>
        <Button
          component={RouterLink}
          to={nekomaidToolsPath("userscript")}
          variant="outlined"
        >
          電腦安裝 userscript
        </Button>
      </Stack>
    </Paper>
  );
}

/** Android 手機：搜尋頁最上面的下載橫幅，關掉後不再顯示 */
export function AppBanner() {
  const [dismissed, setDismissed] = useState(isAppBannerDismissed);
  if (dismissed) {
    return null;
  }

  return (
    <Box
      aria-label="下載 App"
      component="aside"
      sx={{
        alignItems: "center",
        bgcolor: nekomaidSurface.soft,
        borderRadius: 2,
        display: "flex",
        gap: 1.25,
        pl: 1.5,
        pr: 0.5,
        py: 1.25,
      }}
    >
      <Box
        alt=""
        component="img"
        height={40}
        src={`${MASCOT_ASSET_CDN_BASE}/site-icons/nekomaid-icon.webp`}
        sx={{ borderRadius: "12px", flexShrink: 0 }}
        width={40}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontSize={15} fontWeight={700} lineHeight={1.4}>
          用 App 看圖、抓圖
        </Typography>
        <Typography color="text.secondary" fontSize={12} lineHeight={1.4}>
          Android 8.0 以上
        </Typography>
      </Box>
      <Button
        component={RouterLink}
        to={nekomaidToolsPath("app")}
        variant="contained"
      >
        下載
      </Button>
      <IconButton
        aria-label="關閉，不再顯示"
        onClick={() => {
          dismissAppBanner();
          setDismissed(true);
        }}
        sx={{ height: 44, width: 44 }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}
