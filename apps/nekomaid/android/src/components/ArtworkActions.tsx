import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import GridViewIcon from "@mui/icons-material/GridView";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import ShareIcon from "@mui/icons-material/Share";
import { Stack } from "@mui/material";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { CopyrightClaimDialog } from "@/components/nekomaid/CopyrightClaimDialog.tsx";
import { artworkShareUrl, itemSite } from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { BottomMenu } from "@app/components/BottomMenu.tsx";
import { StageButton } from "@app/components/StageButton.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import { shareLink } from "@app/lib/shareText.ts";

/** 作品頁上方的按鈕：返回、頁面總覽、全螢幕、分享、更多（版權申告） */
export function ArtworkActions({
  artwork,
  authorName,
  onOverview,
  onFullscreen,
}: {
  artwork: NekomaidArtwork;
  authorName: string;
  /** 只有一張或動圖時不傳，就不顯示總覽 */
  onOverview?: () => void;
  onFullscreen: () => void;
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  // 申告範圍跟對話框開關分開記，關閉動畫播放時文字才不會跳掉
  const [claimsAuthor, setClaimsAuthor] = useState(false);
  const title = artwork.title || "未命名作品";
  useBackHandler(claimOpen, () => setClaimOpen(false));

  const openClaim = (wholeAuthor: boolean) => {
    setClaimsAuthor(wholeAuthor);
    setClaimOpen(true);
  };

  return (
    <>
      <Stack
        direction="row"
        spacing={1}
        sx={{
          left: 8,
          position: "fixed",
          right: 8,
          top: "calc(8px + var(--safe-top))",
          zIndex: 1,
          // 按鈕之間的空白要能滑動後面的圖片
          pointerEvents: "none",
          "& > *": { pointerEvents: "auto" },
          "& > :first-of-type": { mr: "auto !important" },
        }}
      >
        <StageButton label="返回" onClick={() => navigate(-1)}>
          <ArrowBackIcon />
        </StageButton>
        {onOverview && (
          <StageButton label="頁面總覽" onClick={onOverview}>
            <GridViewIcon />
          </StageButton>
        )}
        <StageButton label="全螢幕看圖" onClick={onFullscreen}>
          <FullscreenIcon />
        </StageButton>
        <StageButton
          label="分享"
          onClick={() => shareLink(title, artworkShareUrl(artwork))}
        >
          <ShareIcon />
        </StageButton>
        <StageButton label="更多" onClick={() => setMenuOpen(true)}>
          <MoreVertIcon />
        </StageButton>
      </Stack>
      <BottomMenu
        actions={[
          {
            label: "版權申告：這件作品",
            icon: <FlagOutlinedIcon />,
            onClick: () => openClaim(false),
          },
          {
            label: "版權申告：這位畫師的所有作品",
            icon: <FlagOutlinedIcon />,
            onClick: () => openClaim(true),
          },
        ]}
        onClose={() => setMenuOpen(false)}
        open={menuOpen}
      />
      <CopyrightClaimDialog
        onClose={() => setClaimOpen(false)}
        open={claimOpen}
        target={{
          site: itemSite(artwork),
          authorId: String(artwork.author_id),
          artworkId: claimsAuthor ? "" : artwork.artwork_id,
          label: claimsAuthor ? authorName : title,
        }}
      />
    </>
  );
}
