import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Box, IconButton, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import mascotStill from "@app/mascot-loading-still.png";
import mascot from "@app/mascot-loading.gif";

const slowAfterMs = 5000;

/**
 * 作品頁的等待畫面：作品資料與第一張圖都好了才收掉。
 * 看板娘動畫包在 App 裡，不跟作品搶網路；第一組文案與網站的載入畫面相同。
 */
export function ArtworkLoading() {
  const navigate = useNavigate();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), slowAfterMs);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Box
      sx={{
        bgcolor: "#FFF8F9",
        color: "#382834",
        display: "grid",
        inset: 0,
        placeItems: "center",
        position: "fixed",
        zIndex: "modal",
      }}
    >
      <IconButton
        aria-label="返回"
        color="inherit"
        onClick={() => navigate(-1)}
        sx={{
          left: 4,
          position: "absolute",
          top: "calc(12px + var(--safe-top))",
        }}
      >
        <ArrowBackIcon />
      </IconButton>
      <Box role="status" sx={{ px: 3, textAlign: "center" }}>
        <picture>
          <source
            media="(prefers-reduced-motion: reduce)"
            srcSet={mascotStill}
          />
          <img alt="" height={210} src={mascot} width={210} />
        </picture>
        <Typography component="p" fontWeight={700} variant="h6">
          {slow ? "這張圖有點重" : "正在搬運資料"}
        </Typography>
        <Typography sx={{ color: "#6E5C68", mt: 0.5 }} variant="body2">
          {slow ? "快搬到了，再等一下喵。" : "再跑幾步就送到了喵。"}
        </Typography>
      </Box>
    </Box>
  );
}
