import FavoriteIcon from "@mui/icons-material/Favorite";
import ImageNotSupportedOutlinedIcon from "@mui/icons-material/ImageNotSupportedOutlined";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import { Box, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link } from "react-router-dom";

import { ArtworkByline } from "@/components/nekomaid/ArtworkByline.tsx";
import {
  artworkPath,
  artworkPhotoCount,
  isAnimatedArtwork,
  isR18Artwork,
} from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { vibrateLongPress } from "@app/lib/haptics.ts";
import { pressFavorite } from "@app/lib/library/favoriteAction.ts";
import { useIsFavorite } from "@app/lib/library/useLibrary.ts";
import { tileRatio } from "@app/lib/masonry.ts";
import { artworkThumb } from "@app/lib/photo.ts";

/** 圖片左下角的標籤；卡片有文字時，張數與動圖改在標題下面顯示 */
function Badges({
  item,
  r18Only,
}: {
  item: NekomaidArtwork;
  r18Only: boolean;
}) {
  const count = artworkPhotoCount(item);
  const animated = isAnimatedArtwork(item);
  const labels = [
    isR18Artwork(item) && "R18",
    !r18Only && animated && "動圖",
    !r18Only && !animated && count > 1 && `${count} 張`,
  ].filter(Boolean);
  return (
    <Stack
      direction="row"
      spacing={0.5}
      sx={{ bottom: 8, left: 8, position: "absolute" }}
    >
      {labels.map((label) => (
        <Box
          key={String(label)}
          sx={{
            alignItems: "center",
            bgcolor: "rgba(23, 17, 14, 0.78)",
            borderRadius: 3,
            color: "#fff",
            display: "flex",
            fontSize: 12,
            fontWeight: 700,
            px: 1,
            py: 0.25,
          }}
        >
          {label === "動圖" && (
            <PlayArrowRoundedIcon sx={{ fontSize: 16, ml: -0.5 }} />
          )}
          {label}
        </Box>
      ))}
    </Stack>
  );
}

/** 列表與相關作品的卡片；只載縮圖，動圖也不自動播放。長按加入收藏，已收藏的選收藏集 */
export function ArtworkTile({
  item,
  square = false,
}: {
  item: NekomaidArtwork;
  /** 相關作品用：固定正方形、不顯示文字 */
  square?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const favorite = useIsFavorite(item);
  const thumb = artworkThumb(item);
  const title = item.title || "未命名作品";
  return (
    <Box
      aria-label={favorite ? `${title}，已收藏` : title}
      component={Link}
      // 長按連結預設是拖曳，會收不到 contextmenu
      draggable={false}
      onContextMenu={(event) => {
        // Android 長按會觸發這個事件；手指開始捲動時不會
        event.preventDefault();
        vibrateLongPress();
        void pressFavorite(item);
      }}
      sx={{
        color: "inherit",
        display: "block",
        textDecoration: "none",
        userSelect: "none",
      }}
      to={artworkPath(item)}
    >
      <Box
        sx={{
          aspectRatio: square ? 1 : tileRatio(item),
          bgcolor: "divider",
          borderRadius: 3.5,
          color: "text.secondary",
          display: "grid",
          overflow: "hidden",
          placeItems: "center",
          position: "relative",
        }}
      >
        {failed || !thumb ? (
          <ImageNotSupportedOutlinedIcon />
        ) : (
          <Box
            alt=""
            component="img"
            decoding="async"
            loading="lazy"
            onError={() => setFailed(true)}
            src={thumb}
            sx={{
              height: "100%",
              inset: 0,
              objectFit: "cover",
              position: "absolute",
              width: "100%",
            }}
          />
        )}
        <Badges item={item} r18Only={!square} />
        {favorite && (
          <Box
            sx={{
              bgcolor: "background.paper",
              borderRadius: "50%",
              color: "primary.main",
              display: "grid",
              height: 28,
              placeItems: "center",
              position: "absolute",
              right: 8,
              top: 8,
              width: 28,
            }}
          >
            <FavoriteIcon sx={{ fontSize: 18 }} />
          </Box>
        )}
      </Box>
      {!square && (
        <Box sx={{ pt: 0.75, px: 0.25 }}>
          <Typography fontSize={14} fontWeight={700} noWrap>
            {title}
          </Typography>
          <ArtworkByline fontSize={13} item={item} />
        </Box>
      )}
    </Box>
  );
}
