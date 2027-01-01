import FilterNoneIcon from "@mui/icons-material/FilterNone";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import { Box, Stack, Typography } from "@mui/material";

import {
  artworkPhotoCount,
  isAnimatedArtwork,
  isR18Artwork,
  itemSite,
  siteLabels,
} from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";

// 自己畫的字母 icon，不是來源站的 logo
const siteIcons: Record<string, { color: string; letter: string }> = {
  pixiv: { color: "#0073C7", letter: "P" },
  nico: { color: "#33251D", letter: "N" },
  tinami: { color: "#B4470F", letter: "T" },
};

/** 來源站的字母 icon */
export function SiteIcon({ site }: { site: string }) {
  const { color, letter } = siteIcons[site] ?? {
    color: "#75635A",
    letter: site.charAt(0).toUpperCase(),
  };
  const label = siteLabels[site] ?? site;
  return (
    <Box
      aria-label={label}
      component="span"
      role="img"
      sx={{
        bgcolor: color,
        borderRadius: "5px",
        color: "#fff",
        flexShrink: 0,
        fontSize: 12,
        fontWeight: 900,
        height: 18,
        lineHeight: "18px",
        textAlign: "center",
        width: 18,
      }}
      title={label}
    >
      {letter}
    </Box>
  );
}

/** 漫畫（附張數）或動圖的 icon；單張插畫不顯示 */
function TypeIcon({ item }: { item: NekomaidArtwork }) {
  const count = artworkPhotoCount(item);
  const animated = isAnimatedArtwork(item);
  if (!animated && count <= 1) return null;
  const label = animated ? "動圖" : `漫畫（共 ${count} 張）`;
  return (
    <Box
      aria-label={label}
      component="span"
      role="img"
      sx={{
        alignItems: "center",
        color: "text.secondary",
        display: "inline-flex",
        flexShrink: 0,
        fontSize: 12,
        fontWeight: 700,
        gap: 0.375,
      }}
      title={label}
    >
      {animated ? (
        <PlayCircleOutlineIcon sx={{ fontSize: 17 }} />
      ) : (
        <>
          <FilterNoneIcon sx={{ fontSize: 14 }} />
          {count}
        </>
      )}
    </Box>
  );
}

function R18Icon() {
  return (
    <Box
      aria-label="R18 作品"
      component="span"
      role="img"
      sx={{
        bgcolor: "#C62828",
        borderRadius: "5px",
        color: "#fff",
        flexShrink: 0,
        fontSize: 12,
        fontWeight: 900,
        height: 18,
        lineHeight: "18px",
        px: "5px",
      }}
      title="R18 作品"
    >
      R18
    </Box>
  );
}

/** 作品頁畫師名前面的 icon：來源、R18、漫畫／動圖。列表的 R18 標在圖片上，所以不放在 ArtworkByline */
export function ArtworkIcons({ item }: { item: NekomaidArtwork }) {
  return (
    <>
      <SiteIcon site={itemSite(item)} />
      {isR18Artwork(item) && <R18Icon />}
      <TypeIcon item={item} />
    </>
  );
}

/** 作品標題下一行：來源 icon、漫畫／動圖 icon、畫師名。網站與 App 的作品卡片共用 */
export function ArtworkByline({
  item,
  fontSize = 14,
}: {
  item: NekomaidArtwork;
  fontSize?: number;
}) {
  const site = itemSite(item);
  return (
    <Stack
      direction="row"
      sx={{ alignItems: "center", color: "text.secondary", gap: 0.75 }}
    >
      <SiteIcon site={site} />
      <TypeIcon item={item} />
      <Typography component="span" noWrap sx={{ fontSize, minWidth: 0 }}>
        {/* 沒有畫師名時（資料缺漏、從舊版 App 收藏的）改顯示來源站 */}
        {item.author_name || (siteLabels[site] ?? site)}
      </Typography>
    </Stack>
  );
}
