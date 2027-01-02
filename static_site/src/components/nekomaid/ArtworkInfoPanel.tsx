import {
  Box,
  Button,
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
import { RelatedArtworkGrid } from "@/components/nekomaid/RelatedArtworkGrid.tsx";
import {
  FavoriteArtworkButton,
  FavoriteTagChip,
  FollowAuthorButton,
} from "@/components/nekomaid/account/FavoriteButtons.tsx";
import {
  artworkShareUrl,
  externalArtworkUrl,
  externalAuthorUrl,
  itemSite,
  nekomaidPath,
} from "@/helpers/nekomaid.ts";
import { imageMetadataLines } from "@/helpers/nekomaidPhoto.ts";
import { shareUrl } from "@/helpers/share.ts";
import type { NekomaidArtwork, NekomaidPhoto } from "@/types/nekomaid.ts";

/** 作品資訊：放在圖片旁邊或下方，直接顯示 */
export function ArtworkInfoPanel({
  artwork,
  authorName,
  recommendations,
  forceRecommendationBlur,
  photo,
}: {
  artwork: NekomaidArtwork;
  authorName: string;
  recommendations: NekomaidArtwork[];
  forceRecommendationBlur: boolean;
  /** 目前看的那張，用來顯示尺寸與檔案大小 */
  photo?: NekomaidPhoto;
}) {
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

  const heading = (
    <Box>
      <Typography
        component="h1"
        fontWeight={950}
        sx={{
          fontSize: { xs: 24, md: 28 },
          lineHeight: 1.25,
          overflowWrap: "anywhere",
        }}
      >
        {title}
      </Typography>
      <Typography
        color="text.secondary"
        component="div"
        sx={{
          mt: 1,
          alignItems: "center",
          columnGap: 0.875,
          display: "flex",
          flexWrap: "wrap",
        }}
        variant="subtitle1"
      >
        <ArtworkIcons item={artwork} />
        <Link
          component={RouterLink}
          to={nekomaidPath(`${itemSite(artwork)}/${artwork.author_id}`)}
          underline="hover"
          sx={{ fontWeight: 800 }}
        >
          {authorName}
        </Link>
        <Box component="span">/</Box>
        <Box component="span">作者 ID：{artwork.author_id}</Box>
      </Typography>
    </Box>
  );
  const photoInfo = photo ? imageMetadataLines(photo) : [];

  return (
    <Paper variant="outlined" sx={{ bgcolor: "transparent", border: 0 }}>
      <Stack spacing={2}>
        {heading}

        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          // 窄欄裡兩個一排、等寬
          sx={{ "& > *": { flex: "1 1 40%", px: 1 } }}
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

        {/* 收藏作品、追蹤畫師（開了帳號功能才顯示） */}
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
          {/* 標籤：點了連到標籤搜尋，右邊小愛心收藏標籤（開了帳號功能才有愛心） */}
          {artwork.tags?.map((tag) => (
            <FavoriteTagChip
              key={tag}
              size="medium"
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

        <RelatedArtworkGrid
          items={recommendations}
          forceBlur={forceRecommendationBlur}
        />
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
