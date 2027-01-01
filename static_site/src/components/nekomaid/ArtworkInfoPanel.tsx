import {
  Box,
  Button,
  Chip,
  Link,
  Paper,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import ShareIcon from "@mui/icons-material/Share";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { ArtworkIcons } from "@/components/nekomaid/ArtworkByline.tsx";
import { CompactRecommendations } from "@/components/nekomaid/CompactRecommendations.tsx";
import { RelatedArtworkGrid } from "@/components/nekomaid/RelatedArtworkGrid.tsx";
import {
  FavoriteArtworkButton,
  FavoriteTagChip,
  FollowAuthorButton,
} from "@/components/nekomaid/account/FavoriteButtons.tsx";
import {
  artworkPhotoCount,
  artworkShareUrl,
  externalArtworkUrl,
  externalAuthorUrl,
  isAnimatedArtwork,
  isR18Artwork,
  itemSite,
  nekomaidPath,
  siteLabels,
} from "@/helpers/nekomaid.ts";
import { imageMetadataLines } from "@/helpers/nekomaidPhoto.ts";
import { shareUrl } from "@/helpers/share.ts";
import type { NekomaidArtwork, NekomaidPhoto } from "@/types/nekomaid.ts";

const overlaySx = {
  backdropFilter: "blur(18px)",
  bgcolor: "rgba(255, 255, 255, 0.92)",
  borderRadius: 2,
  boxShadow: "0 18px 60px rgba(15, 23, 42, 0.24)",
  maxHeight: { xs: "58vh", md: "min(68vh, 720px)" },
  overflow: "auto",
  p: { xs: 2, md: 2.5 },
};

/**
 * 作品資訊。overlay：浮在看圖區上的卡片（faryne.dev/nekomaid）；
 * side：放在圖片旁邊或下方、直接顯示（neko.maid.tw）
 */
export function ArtworkInfoPanel({
  artwork,
  authorName,
  recommendations,
  forceRecommendationBlur,
  placement = "overlay",
  photo,
}: {
  artwork: NekomaidArtwork;
  authorName: string;
  recommendations: NekomaidArtwork[];
  forceRecommendationBlur: boolean;
  placement?: "overlay" | "side";
  /** 目前看的那張；side 才會顯示尺寸與檔案大小 */
  photo?: NekomaidPhoto;
}) {
  const side = placement === "side";
  const title = artwork.title || "未命名作品";
  const [shareNotice, setShareNotice] = useState("");

  const handleShare = async () => {
    const result = await shareUrl({
      title: `${title} | 難以名狀的抓圖器`,
      url: artworkShareUrl(artwork),
    });
    if (result === "copied") {
      setShareNotice("分享連結已複製");
    } else if (result === "failed") {
      setShareNotice("無法分享連結");
    }
  };

  // faryne.dev/nekomaid 用文字標籤；neko.maid.tw 改成畫師名前面的 icon
  const badges = (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      <Chip label={siteLabels[itemSite(artwork)] ?? itemSite(artwork)} />
      {isR18Artwork(artwork) && (
        <Chip color="error" label="R18" variant="outlined" />
      )}
      {artworkPhotoCount(artwork) > 1 && (
        <Chip
          label={`漫畫（共${artworkPhotoCount(artwork)}張）`}
          variant="outlined"
        />
      )}
      {isAnimatedArtwork(artwork) && (
        <Chip color="secondary" label="動圖" variant="outlined" />
      )}
    </Stack>
  );
  const heading = (
    <Box>
      <Typography
        component={side ? "h1" : "h2"}
        fontWeight={950}
        sx={
          side
            ? {
                fontSize: { xs: 24, md: 28 },
                lineHeight: 1.25,
                overflowWrap: "anywhere",
              }
            : {
                fontSize: { xs: "1.65rem", md: "2.25rem" },
                lineHeight: 1.15,
              }
        }
      >
        {title}
      </Typography>
      <Typography
        color="text.secondary"
        component="div"
        sx={{
          mt: 1,
          ...(side && {
            alignItems: "center",
            columnGap: 0.875,
            display: "flex",
            flexWrap: "wrap",
          }),
        }}
        variant="subtitle1"
      >
        {side ? <ArtworkIcons item={artwork} /> : "by "}
        <Link
          component={RouterLink}
          to={nekomaidPath(`${itemSite(artwork)}/${artwork.author_id}`)}
          underline="hover"
          sx={{ fontWeight: 800 }}
        >
          {authorName}
        </Link>
        <Box component="span" sx={{ mx: side ? 0 : 0.75 }}>
          /
        </Box>
        <Box component="span">作者 ID：{artwork.author_id}</Box>
      </Typography>
    </Box>
  );
  const photoInfo = side && photo ? imageMetadataLines(photo) : [];

  return (
    <Paper
      variant="outlined"
      sx={side ? { bgcolor: "transparent", border: 0 } : overlaySx}
    >
      <Stack spacing={2}>
        {!side && badges}
        {heading}

        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          // 窄欄裡兩個一排、等寬
          sx={side ? { "& > *": { flex: "1 1 40%", px: 1 } } : undefined}
        >
          {externalArtworkUrl(artwork) && (
            <Button
              component="a"
              href={externalArtworkUrl(artwork)}
              target="_blank"
              rel="noreferrer"
              startIcon={<OpenInNewIcon />}
              variant="contained"
            >
              圖片原始頁
            </Button>
          )}
          {externalAuthorUrl(artwork) && (
            <Button
              component="a"
              href={externalAuthorUrl(artwork)}
              target="_blank"
              rel="noreferrer"
              variant="outlined"
            >
              畫師頁面
            </Button>
          )}
          <Button
            component={RouterLink}
            to={nekomaidPath(`${itemSite(artwork)}/${artwork.author_id}`)}
            variant="outlined"
          >
            同畫師作品
          </Button>
          <Button
            onClick={handleShare}
            startIcon={<ShareIcon />}
            variant="outlined"
          >
            分享
          </Button>
        </Stack>

        {/* 收藏作品、追蹤畫師（只在 neko.maid.tw 顯示） */}
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <FavoriteArtworkButton
            artworkId={artwork.artwork_id}
            authorId={String(artwork.author_id)}
            site={itemSite(artwork)}
          />
          <FollowAuthorButton
            authorId={String(artwork.author_id)}
            site={itemSite(artwork)}
          />
        </Stack>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {/* 標籤：點了連到標籤搜尋，右邊小愛心收藏標籤（只在 neko.maid.tw 有愛心） */}
          {artwork.tags?.map((tag) => (
            <FavoriteTagChip
              key={tag}
              size={side ? "medium" : "small"}
              tag={tag}
              to={nekomaidPath(`?tag=${encodeURIComponent(tag)}`)}
            />
          ))}
        </Stack>

        {photoInfo.length > 0 && (
          <Typography color="text.secondary" fontSize={13}>
            這張圖：{photoInfo.join("，")}
          </Typography>
        )}

        {side ? (
          <RelatedArtworkGrid
            items={recommendations}
            forceBlur={forceRecommendationBlur}
          />
        ) : (
          <CompactRecommendations
            items={recommendations}
            forceBlur={forceRecommendationBlur}
          />
        )}
      </Stack>
      <Snackbar
        autoHideDuration={2400}
        message={shareNotice}
        onClose={() => setShareNotice("")}
        open={Boolean(shareNotice)}
      />
    </Paper>
  );
}
