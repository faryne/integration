import ImageNotSupportedOutlinedIcon from "@mui/icons-material/ImageNotSupportedOutlined";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import { Box, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  artworkPath,
  artworkPhotoCount,
  isAnimatedArtwork,
  isR18Artwork,
  itemSite,
  siteLabels,
} from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { tileRatio } from "@app/lib/masonry.ts";
import { artworkThumb } from "@app/lib/photo.ts";

function Badges({ item }: { item: NekomaidArtwork }) {
  const count = artworkPhotoCount(item);
  const animated = isAnimatedArtwork(item);
  const labels = [
    isR18Artwork(item) && "R18",
    animated && "動圖",
    !animated && count > 1 && `${count} 張`,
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

/** 列表與相關作品的卡片；只載縮圖，動圖也不自動播放 */
export function ArtworkTile({
  item,
  square = false,
}: {
  item: NekomaidArtwork;
  /** 相關作品用：固定正方形、不顯示文字 */
  square?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const thumb = artworkThumb(item);
  const title = item.title || "未命名作品";
  const site = itemSite(item);
  return (
    <Box
      aria-label={title}
      component={Link}
      sx={{ color: "inherit", display: "block", textDecoration: "none" }}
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
        <Badges item={item} />
      </Box>
      {!square && (
        <Box sx={{ pt: 0.75, px: 0.25 }}>
          <Typography fontSize={14} fontWeight={700} noWrap>
            {title}
          </Typography>
          <Typography color="text.secondary" fontSize={12} noWrap>
            {siteLabels[site] ?? site}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
