import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Box, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ArtworkIcons } from "@/components/nekomaid/ArtworkByline.tsx";
import { itemSite } from "@/helpers/nekomaid.ts";
import type { NekomaidArtwork, NekomaidPhoto } from "@/types/nekomaid.ts";
import { ArtworkTile } from "@app/components/ArtworkTile.tsx";
import { PhotoInfo } from "@app/components/PhotoInfo.tsx";
import { PillChip } from "@app/components/PillChip.tsx";
import { artworkKey } from "@app/lib/photo.ts";
import { emptyFilters, filtersToSearch } from "@app/lib/searchFilters.ts";

/** 抽屜收合時露出的部分：標題、來源等 icon 與畫師 */
export function ArtworkHeader({
  artwork,
  authorName,
  action,
}: {
  artwork: NekomaidArtwork;
  authorName: string;
  /** 標題右邊的按鈕 */
  action: ReactNode;
}) {
  const site = itemSite(artwork);
  return (
    <Box sx={{ pb: 1, px: 2.5 }}>
      <Stack direction="row" spacing={1} sx={{ mr: -1 }}>
        <Typography
          component="h1"
          fontWeight={900}
          sx={{
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            display: "-webkit-box",
            flex: 1,
            fontSize: 22,
            lineHeight: 1.3,
            minWidth: 0,
            overflow: "hidden",
          }}
        >
          {artwork.title || "未命名作品"}
        </Typography>
        {action}
      </Stack>
      <Stack
        alignItems="center"
        component={Link}
        direction="row"
        draggable={false}
        justifyContent="space-between"
        sx={{ color: "inherit", minHeight: 52, textDecoration: "none" }}
        to={`/${site}/${artwork.author_id}`}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" sx={{ alignItems: "center", gap: 0.75 }}>
            <ArtworkIcons item={artwork} />
            <Typography fontSize={15} fontWeight={700} noWrap>
              {authorName}
            </Typography>
          </Stack>
          <Typography color="text.secondary" fontSize={12}>
            看這位畫師的作品
          </Typography>
        </Box>
        <ChevronRightIcon />
      </Stack>
    </Box>
  );
}

/** 抽屜展開後的部分：圖片資訊、標籤、相關作品 */
export function ArtworkMore({
  artwork,
  photo,
  page,
  recommendations,
}: {
  artwork: NekomaidArtwork;
  /** 目前看的那張 */
  photo?: NekomaidPhoto;
  /** 第幾張（從 1 開始）；只有一張時不傳 */
  page?: number;
  recommendations: NekomaidArtwork[];
}) {
  const navigate = useNavigate();
  return (
    <Stack spacing={2} sx={{ pb: 2.5, pt: 0.5 }}>
      {photo && <PhotoInfo page={page} photo={photo} />}
      <Stack direction="row" flexWrap="wrap" gap={1} sx={{ px: 2.5 }}>
        {artwork.tags?.map((tag) => (
          <PillChip
            key={tag}
            label={`#${tag}`}
            onClick={() =>
              navigate({
                pathname: "/",
                search: filtersToSearch({ ...emptyFilters, tags: [tag] }),
              })
            }
          />
        ))}
      </Stack>
      {recommendations.length > 0 && (
        <Box>
          <Typography
            component="h2"
            fontSize={16}
            fontWeight={900}
            sx={{ mb: 1, px: 2.5 }}
          >
            相關作品
          </Typography>
          <Stack
            className="hide-scrollbar"
            direction="row"
            spacing={1.25}
            sx={{ overflowX: "auto", px: 2.5 }}
          >
            {recommendations.map((item) => (
              <Box key={artworkKey(item)} sx={{ flex: "none", width: 124 }}>
                <ArtworkTile item={item} square />
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}
