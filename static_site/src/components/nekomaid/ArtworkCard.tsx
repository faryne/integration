import { Box, Paper, Stack, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { Link as RouterLink } from "react-router-dom";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { ArtworkByline } from "@/components/nekomaid/ArtworkByline.tsx";
import { nekomaidSurface } from "@/components/nekomaid/nekomaidTheme.ts";
import { FavoriteHeart } from "@/components/nekomaid/account/FavoriteButtons.tsx";
import {
  artworkPath,
  isR18Artwork,
  itemSite,
  useR18Confirmed,
} from "@/helpers/nekomaid.ts";

/** 確認年齡後圖片不再模糊，改在左下角標示；樣式與 App 的卡片一致 */
function R18Badge() {
  return (
    <Box
      sx={{
        bgcolor: "rgba(23, 17, 14, 0.78)",
        borderRadius: 3,
        bottom: 8,
        color: "#fff",
        fontSize: 12,
        fontWeight: 700,
        left: 8,
        position: "absolute",
        px: 1,
        py: 0.25,
        zIndex: 1,
      }}
    >
      R18
    </Box>
  );
}

export function ArtworkCard({
  item,
  forceBlur = false,
  priority = false,
  sx,
}: {
  item: NekomaidArtwork;
  forceBlur?: boolean;
  /** 一進頁面就看得到的卡片：圖片優先載入，不延遲 */
  priority?: boolean;
  sx?: SxProps<Theme>;
}) {
  const site = itemSite(item);
  const r18Confirmed = useR18Confirmed();
  const isR18 = !r18Confirmed && (forceBlur || isR18Artwork(item));
  // 圖片填滿卡片，用 480 px 縮圖；還沒補做的先放大原本的小縮圖
  const thumb = item.thumb_480 || item.thumb || item.photos?.[0]?.url;

  return (
    <Paper
      component={RouterLink}
      to={artworkPath(item)}
      variant="outlined"
      sx={{
        bgcolor: "background.paper",
        borderRadius: 2,
        color: "inherit",
        display: "block",
        overflow: "hidden",
        textDecoration: "none",
        transition: "transform 160ms ease, box-shadow 160ms ease",
        "&:hover": {
          boxShadow: "0 16px 38px rgba(15, 23, 42, 0.16)",
          transform: "translateY(-3px)",
        },
        ...sx,
      }}
    >
      <Box
        sx={{
          alignItems: "center",
          aspectRatio: "3 / 4",
          bgcolor: nekomaidSurface.well,
          display: "flex",
          justifyContent: "center",
          overflow: "hidden",
          position: "relative",
        }}
      >
        <FavoriteHeart
          artworkId={item.artwork_id}
          authorId={String(item.author_id)}
          site={site}
        />
        {r18Confirmed && isR18Artwork(item) && <R18Badge />}
        {thumb && (
          <Box
            sx={{
              display: "flex",
              height: "100%",
              overflow: "hidden",
              position: "relative",
              width: "100%",
            }}
          >
            <Box
              component="img"
              src={thumb}
              alt={item.title}
              fetchPriority={priority ? "high" : undefined}
              loading={priority ? "eager" : "lazy"}
              sx={{
                display: "block",
                filter: isR18 ? "blur(10px)" : "none",
                height: "100%",
                objectFit: "cover",
                transform: isR18 ? "scale(1.04)" : "none",
                width: "100%",
              }}
            />
            {isR18 && (
              <Box
                sx={{
                  alignItems: "center",
                  bgcolor: "rgba(17, 24, 39, 0.54)",
                  color: "#fff",
                  display: "flex",
                  fontSize: 12,
                  fontWeight: 900,
                  inset: 0,
                  justifyContent: "center",
                  letterSpacing: 0.8,
                  position: "absolute",
                }}
              >
                R18
              </Box>
            )}
          </Box>
        )}
      </Box>
      <Stack spacing={0.5} sx={{ p: 1.5 }}>
        <Typography fontWeight={800} noWrap title={item.title}>
          {item.title || "未命名作品"}
        </Typography>
        <ArtworkByline item={item} />
      </Stack>
    </Paper>
  );
}
