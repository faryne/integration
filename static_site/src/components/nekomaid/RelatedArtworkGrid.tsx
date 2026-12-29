import { useEffect, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { nekomaidSurface } from "@/components/nekomaid/nekomaidTheme.ts";
import {
  artworkPath,
  isR18Artwork,
  itemSite,
  useR18Confirmed,
} from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";

const initialCount = 6;

/** 作品資訊欄裡的相關作品：一排三張小圖，先顯示六張。R18 在確認年齡前模糊 */
export function RelatedArtworkGrid({
  items,
  forceBlur = false,
}: {
  items: NekomaidArtwork[];
  forceBlur?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const r18Confirmed = useR18Confirmed();
  // 換到另一件作品時收回六張；重新整理同一件不受影響
  const itemsKey = items.map((item) => item.artwork_id).join();

  useEffect(() => {
    setExpanded(false);
  }, [itemsKey]);

  if (items.length === 0) {
    return null;
  }

  return (
    <Box>
      <Typography
        component="h2"
        fontSize={18}
        fontWeight={700}
        sx={{ mb: 1.25 }}
      >
        其他相關作品（{items.length} 張）
      </Typography>
      <Box
        sx={{
          columnGap: 1.25,
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(3, minmax(0, 1fr))",
            sm: "repeat(6, minmax(0, 1fr))",
            lg: "repeat(3, minmax(0, 1fr))",
          },
          rowGap: 1.5,
        }}
      >
        {(expanded ? items : items.slice(0, initialCount)).map((item) => {
          const blur = !r18Confirmed && (forceBlur || isR18Artwork(item));
          const title = item.title || "未命名作品";
          return (
            <Box
              component={RouterLink}
              key={`${itemSite(item)}-${item.author_id}-${item.artwork_id}`}
              sx={{ color: "inherit", minWidth: 0, textDecoration: "none" }}
              title={title}
              to={artworkPath(item)}
            >
              <Box
                sx={{
                  aspectRatio: "1",
                  bgcolor: nekomaidSurface.well,
                  borderRadius: "14px",
                  overflow: "hidden",
                  position: "relative",
                }}
              >
                <Box
                  alt=""
                  component="img"
                  loading="lazy"
                  src={item.thumb_480 || item.thumb || item.photos?.[0]?.url}
                  sx={{
                    display: "block",
                    filter: blur ? "blur(10px)" : "none",
                    height: "100%",
                    objectFit: "cover",
                    width: "100%",
                  }}
                />
                {blur && (
                  <Box
                    sx={{
                      bgcolor: "rgba(23, 17, 14, 0.54)",
                      color: "#fff",
                      display: "grid",
                      fontSize: 12,
                      fontWeight: 900,
                      inset: 0,
                      placeItems: "center",
                      position: "absolute",
                    }}
                  >
                    R18
                  </Box>
                )}
              </Box>
              <Typography
                fontSize={13}
                fontWeight={700}
                noWrap
                sx={{ mt: 0.5 }}
              >
                {title}
              </Typography>
            </Box>
          );
        })}
      </Box>
      {!expanded && items.length > initialCount && (
        <Button
          fullWidth
          onClick={() => setExpanded(true)}
          sx={{ mt: 1.5 }}
          variant="outlined"
        >
          顯示全部 {items.length} 張
        </Button>
      )}
    </Box>
  );
}
