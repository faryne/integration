import { Box, CircularProgress } from "@mui/material";
import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router-dom";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { AgeDialog } from "@app/components/AgeDialog.tsx";
import { StatusMessage } from "@app/components/StatusMessage.tsx";
import { useDarkSystemBars } from "@app/lib/systemBars.ts";
import type { useArtwork } from "@app/lib/useArtwork.ts";
import { stageColor } from "@app/theme.ts";

/** 作品載入中、找不到、R18 未確認時的畫面；都通過才顯示內容 */
export function ArtworkGate({
  state,
  loading,
  children,
}: {
  state: ReturnType<typeof useArtwork>;
  /** 淺色的等待畫面，蓋在內容上面；內容在底下先載入圖片。不傳就只在讀取作品時轉圈 */
  loading?: ReactNode;
  children: (artwork: NekomaidArtwork) => ReactNode;
}) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  useDarkSystemBars(!loading);
  const { detail, artwork, blocked } = state;

  const content = () => {
    if (detail.isLoading)
      return <CircularProgress aria-label="載入中" color="inherit" />;
    if (!artwork)
      return (
        <StatusMessage
          actionLabel="返回"
          description="作品可能已經移除，或網路連線有問題。"
          onAction={() => navigate(-1)}
          title="無法顯示這個作品"
        />
      );
    if (blocked)
      return (
        <StatusMessage
          actionLabel="確認年齡"
          description="確認年滿 18 歲後才會顯示。"
          onAction={() => setConfirming(true)}
          title="這個作品包含成人內容"
        />
      );
    return null;
  };
  const placeholder = content();

  return (
    <Box sx={{ bgcolor: stageColor, minHeight: "100dvh" }}>
      {placeholder ? (
        <Box
          sx={{
            color: "#fff",
            display: "grid",
            minHeight: "100dvh",
            placeItems: "center",
          }}
        >
          {placeholder}
        </Box>
      ) : (
        children(artwork!)
      )}
      {loading}
      <AgeDialog onClose={() => setConfirming(false)} open={confirming} />
    </Box>
  );
}
