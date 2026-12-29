import {
  Alert,
  Box,
  Button,
  Grid,
  Skeleton,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link as RouterLink,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  useNekomaidArtworkDetail,
  useNekomaidSearch,
} from "@/apis/nekomaid/search.ts";
import { ArtworkCard } from "@/components/nekomaid/ArtworkCard.tsx";
import {
  AgeConfirmationDialog,
  AgeConfirmationPanel,
} from "@/components/common/AgeConfirmation.tsx";
import { ImageViewer } from "@/components/common/ImageViewer.tsx";
import { EsCursorPagination } from "@/components/common/EsCursorPagination.tsx";
import { isVideoMedia, VideoViewer } from "@/components/common/VideoViewer.tsx";
import { CollapsibleRelatedTags } from "@/components/nekomaid/CollapsibleRelatedTags.tsx";
import {
  AppBanner,
  AppPromotionCard,
} from "@/components/nekomaid/AppPromotion.tsx";
import { ArtworkInfoPanel } from "@/components/nekomaid/ArtworkInfoPanel.tsx";
import { ArtworkViewerLayout } from "@/components/nekomaid/ArtworkViewerLayout.tsx";
import { CollapsibleSearchPanel } from "@/components/nekomaid/CollapsibleSearchPanel.tsx";
import { RelatedTagRow } from "@/components/nekomaid/RelatedTagRow.tsx";
import { nekomaidViewerTone } from "@/components/nekomaid/nekomaidTheme.ts";
import {
  FollowAuthorButton,
  FollowTagButton,
} from "@/components/nekomaid/account/FavoriteButtons.tsx";
import { NekomaidBreadcrumb } from "@/components/nekomaid/NekomaidBreadcrumb.tsx";
import { SearchPanel } from "@/components/nekomaid/SearchPanel.tsx";
import {
  activeFilterLabels,
  type NekomaidSearchFormValue,
} from "@/components/nekomaid/searchForm.ts";
import {
  PaypalDonateCard,
  ToolsPromotionCard,
} from "@/components/nekomaid/SidebarCards.tsx";
import {
  artworkPhotoCount,
  isNekomaidSite,
  isR18Artwork,
  itemSite,
  nekomaidPath,
  nekomaidTargetPath,
  siteLabels,
  setR18ConfirmedCookie,
  useR18Confirmed,
} from "@/helpers/nekomaid.ts";
import { isAndroidUserAgent, isMobileUserAgent } from "@/helpers/device.ts";
import { imageMetadataLines } from "@/helpers/nekomaidPhoto.ts";
import { useNekomaidImageRetry } from "@/helpers/nekomaidImageRetry.ts";
import { useTitle } from "@/helpers/title.tsx";
import { ErrorPage } from "@/pages/ErrorPage.tsx";
import type { NekomaidArtwork } from "@/types/nekomaid.ts";

function DetailContent({
  artwork,
  authorName,
  recommendations,
  forceRecommendationBlur,
  onImageError,
  initialPhotoIndex,
  onPhotoIndexChange,
}: {
  artwork: NekomaidArtwork;
  authorName: string;
  recommendations: NekomaidArtwork[];
  forceRecommendationBlur: boolean;
  onImageError?: () => void;
  initialPhotoIndex?: number;
  onPhotoIndexChange?: (index: number) => void;
}) {
  // neko.maid.tw：資訊直接放在圖片旁邊（窄畫面在下方），不用按鈕打開、也不蓋住圖
  const side = isNekomaidSite();
  const viewerAnchorRef = useRef<HTMLDivElement | null>(null);
  const photos = artwork.photos ?? [];
  const hasVideo = photos.some(isVideoMedia);
  const imagePhotos = hasVideo
    ? photos
    : photos.map((photo) => ({
        ...photo,
        description: photo.description,
        metadataLines: side ? undefined : imageMetadataLines(photo),
      }));
  const viewerTitle = artwork.title || "未命名作品";
  const infoPanel = (
    <ArtworkInfoPanel
      artwork={artwork}
      authorName={authorName}
      recommendations={recommendations}
      forceRecommendationBlur={forceRecommendationBlur}
      placement={side ? "side" : "overlay"}
      photo={
        hasVideo
          ? undefined
          : photos[Math.min(initialPhotoIndex ?? 0, photos.length - 1)]
      }
    />
  );
  const overlayInfo = side ? undefined : (
    <Box sx={{ maxWidth: { xs: "100%", md: 520, xl: 620 } }}>{infoPanel}</Box>
  );
  const viewerProps = {
    bare: side,
    title: viewerTitle,
    tone: side ? nekomaidViewerTone : undefined,
  };
  const viewer = hasVideo ? (
    <VideoViewer {...viewerProps} videos={photos}>
      {overlayInfo}
    </VideoViewer>
  ) : (
    <ImageViewer
      {...viewerProps}
      initialIndex={initialPhotoIndex}
      onImageError={onImageError}
      onIndexChange={onPhotoIndexChange}
      photos={imagePhotos}
    >
      {overlayInfo}
    </ImageViewer>
  );
  const viewerKey = `${itemSite(artwork)}-${artwork.author_id}-${artwork.artwork_id}`;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      viewerAnchorRef.current?.scrollIntoView({
        behavior: "smooth",
        // 資訊接在圖片下面時整塊會比畫面高，置中會捲過圖片
        block: side ? "start" : "center",
      });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [viewerKey]);

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <NekomaidBreadcrumb
        site={itemSite(artwork)}
        authorId={artwork.author_id}
        authorName={authorName}
        title={artwork.title}
        artworkId={artwork.artwork_id}
        claimable
      />
      <Box
        id="nekomaid-artwork-viewer"
        ref={viewerAnchorRef}
        sx={{ scrollMarginBlock: "24px" }}
      >
        {side ? (
          <ArtworkViewerLayout info={infoPanel}>{viewer}</ArtworkViewerLayout>
        ) : (
          viewer
        )}
      </Box>
    </Stack>
  );
}

function DetailPage({
  site,
  authorId,
  artworkId,
}: {
  site: string;
  authorId: string;
  artworkId: string;
}) {
  const detail = useNekomaidArtworkDetail(site, authorId, artworkId);
  const [searchParams, setSearchParams] = useSearchParams();
  const pageParam = Number.parseInt(searchParams.get("p") ?? "", 10);
  const initialPhotoIndex =
    Number.isFinite(pageParam) && pageParam > 0 ? pageParam - 1 : 0;
  const handlePhotoIndexChange = (index: number) => {
    const next = new URLSearchParams(searchParams);
    if (index > 0) {
      next.set("p", String(index + 1));
    } else {
      next.delete("p");
    }
    setSearchParams(next, { replace: true });
  };
  const artwork = detail.data?.artwork;
  const author = detail.data?.author;
  const recommendations = detail.data?.recommendations?.slice(0, 24) ?? [];
  const r18Confirmed = useR18Confirmed();
  const requiresAgeConfirmation = artwork ? isR18Artwork(artwork) : false;
  const canShowArtworkImages = !requiresAgeConfirmation || r18Confirmed;
  const authorLabel =
    author?.nickname || `作者 ${artwork?.author_id ?? authorId}`;
  const detailDescription = artwork
    ? [
        `「${artwork.title || artwork.artwork_id}」`,
        `作者：${authorLabel}`,
        `來源：${siteLabels[itemSite(artwork)] ?? itemSite(artwork)}`,
        artworkPhotoCount(artwork) > 1
          ? `漫畫（共${artworkPhotoCount(artwork)}張）`
          : "",
      ]
        .filter(Boolean)
        .join("，")
    : undefined;
  const confirmR18 = () => {
    setR18ConfirmedCookie();
  };
  const handleImageError = useNekomaidImageRetry(
    `${site}/${authorId}/${artworkId}`,
    detail,
  );

  useTitle(artwork?.title ?? "難以名狀的抓圖器", {
    description: detailDescription,
    image:
      artwork && !isR18Artwork(artwork)
        ? artwork.thumb || artwork.photos?.[0]?.url
        : undefined,
    path: nekomaidTargetPath(site, authorId, artworkId),
    type: "article",
  });

  if (detail.isLoading) {
    return <Skeleton height={420} variant="rounded" />;
  }

  if (detail.isError || !artwork) {
    return (
      <ErrorPage
        code={404}
        backUrl={nekomaidPath()}
        message="找不到這個作品。請確認連結是否正確，或回到難以名狀的抓圖器重新搜尋。"
      />
    );
  }

  return (
    <Stack spacing={3}>
      {canShowArtworkImages ? (
        <DetailContent
          artwork={artwork}
          authorName={authorLabel}
          recommendations={recommendations}
          forceRecommendationBlur={requiresAgeConfirmation && !r18Confirmed}
          onImageError={handleImageError}
          initialPhotoIndex={initialPhotoIndex}
          onPhotoIndexChange={handlePhotoIndexChange}
        />
      ) : (
        <AgeConfirmationPanel
          description="請先確認你已年滿 18 歲，確認後才會顯示完整圖片。"
          onConfirm={confirmR18}
          title="這個作品包含成人內容"
        />
      )}

      <AgeConfirmationDialog
        description="這個作品標示為 R18。請確認你已年滿 18 歲，並同意繼續瀏覽成人內容。"
        leaveTo={nekomaidPath()}
        onConfirm={confirmR18}
        open={requiresAgeConfirmation && !r18Confirmed}
      />
    </Stack>
  );
}

// 手機：上一頁、下一頁放同一排，筆數放下面
const compactPaginationSx = {
  display: { xs: "grid", sm: "flex" },
  gap: 1,
  gridTemplateColumns: "auto auto",
  justifyContent: "center",
  textAlign: "center",
  // Stack 的 spacing 會替每個項目加外距，這裡改用 gap
  "&& > *": { m: 0 },
  "& > button": { gridRow: 1 },
  "& > p": { gridColumn: "1 / -1" },
};

function ListPage({
  routeSite,
  routeAuthorId,
}: {
  routeSite?: string;
  routeAuthorId?: string;
}) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const tag = query.get("tag") ?? "";
  const site = routeSite ?? query.get("site") ?? "";
  const rating = query.get("rating") ?? "";
  const type = query.get("type") ?? "";
  const wallpaper = query.get("wallpaper") ?? "";
  const minWidth = query.get("min_width") ?? "";
  const cursor = query.get("cursor") ?? "";
  const [cursorHistory, setCursorHistory] = useState<string[]>([]);
  const search = useNekomaidSearch({
    site: routeSite,
    authorId: routeAuthorId,
    tag,
    sites: routeSite ? undefined : site,
    rating,
    type,
    wallpaper,
    min_width: minWidth,
    cursor,
  });
  const payload = search.data?.data;
  const artworks = payload?.artworks ?? payload?.items ?? [];
  const total = search.data?.total;
  const author = payload?.author;
  const tags = useMemo(
    () =>
      Array.from(
        new Set([
          ...(payload?.relative_tags ?? []),
          ...artworks.flatMap((item) => item.tags ?? []),
        ]),
      ).slice(0, 40),
    [artworks, payload?.relative_tags],
  );

  useTitle("難以名狀的抓圖器", { path: nekomaidPath() });

  // 側邊欄排到結果下面的寬度：搜尋條件改放最上面、可以收合
  // 查詢條件寫成字串：faryne.dev/nekomaid 沒有主題，用函式取斷點會拿到 null
  const wide = useMediaQuery("(min-width:1200px)", { noSsr: true });
  const compact = isNekomaidSite() && !wide;
  const searchValue = {
    site: routeSite ? "" : site,
    tag,
    rating,
    type,
    wallpaper,
    minWidth,
  };

  const applySearch = (next: NekomaidSearchFormValue) => {
    const params = new URLSearchParams();
    if (next.tag) params.set("tag", next.tag);
    if (next.site) params.set("site", next.site);
    if (next.rating) params.set("rating", next.rating);
    if (next.type) params.set("type", next.type);
    if (next.wallpaper) params.set("wallpaper", next.wallpaper);
    if (next.minWidth) params.set("min_width", next.minWidth);
    setCursorHistory([]);
    navigate(toListPath(params));
  };

  const toListPath = (params: URLSearchParams) => {
    const base = [routeSite, routeAuthorId].filter(Boolean).join("/");
    const queryString = params.toString();
    if (base) {
      return nekomaidPath(`${base}${queryString ? `?${queryString}` : ""}`);
    }
    return queryString ? `${nekomaidPath()}?${queryString}` : nekomaidPath();
  };

  const toSearchParams = (nextCursor?: string) => {
    const params = new URLSearchParams();
    if (tag) params.set("tag", tag);
    if (!routeSite && site) params.set("site", site);
    if (rating) params.set("rating", rating);
    if (type) params.set("type", type);
    if (wallpaper) params.set("wallpaper", wallpaper);
    if (minWidth) params.set("min_width", minWidth);
    if (nextCursor) params.set("cursor", nextCursor);
    return params;
  };

  return (
    <Box
      sx={{
        display: "grid",
        gap: 3,
        gridTemplateColumns: { xs: "1fr", lg: "320px minmax(0, 1fr)" },
      }}
    >
      <Box sx={{ order: { xs: 2, lg: 1 } }}>
        <Box sx={{ position: { md: "sticky" }, top: 24 }}>
          <Stack spacing={2}>
            {!compact && (
              <SearchPanel onSearch={applySearch} value={searchValue} />
            )}
            {!isNekomaidSite() ? (
              <ToolsPromotionCard />
            ) : (
              !isMobileUserAgent() &&
              !isAndroidUserAgent() && <AppPromotionCard />
            )}
            <PaypalDonateCard />
          </Stack>
        </Box>
      </Box>
      <Box sx={{ minWidth: 0, order: { xs: 1, lg: 2 } }}>
        <Stack spacing={compact ? 1.5 : 2.5}>
          {isNekomaidSite() && isAndroidUserAgent() && <AppBanner />}
          {compact && (
            <CollapsibleSearchPanel
              onSearch={applySearch}
              value={searchValue}
            />
          )}
          {(routeSite || routeAuthorId || author?.nickname) && (
            <NekomaidBreadcrumb
              site={routeSite}
              authorId={routeAuthorId}
              authorName={author?.nickname}
            />
          )}

          <Stack
            direction={compact ? "row" : { xs: "column", sm: "row" }}
            alignItems={compact ? "center" : undefined}
            flexWrap={compact ? "wrap" : undefined}
            useFlexGap={compact}
            justifyContent="space-between"
            spacing={1.5}
          >
            <Box>
              <Typography fontWeight={900} variant={compact ? "h6" : "h5"}>
                搜尋結果
              </Typography>
              <Typography color="text.secondary" variant="body2">
                {author?.nickname
                  ? `${author.nickname} 的作品`
                  : typeof total === "number"
                    ? `共 ${total.toLocaleString()} 筆資料`
                    : "讀取中"}
                {compact &&
                  activeFilterLabels(searchValue).map((label) => ` · ${label}`)}
              </Typography>
            </Box>
            <Stack
              direction="row"
              spacing={1}
              alignItems={compact ? "center" : "flex-start"}
              flexWrap={compact ? "wrap" : undefined}
              useFlexGap={compact}
            >
              {routeSite && routeAuthorId && (
                <FollowAuthorButton authorId={routeAuthorId} site={routeSite} />
              )}
              {tag && <FollowTagButton tag={tag} />}
              <Button
                component={RouterLink}
                sx={compact ? { px: 1 } : undefined}
                to={nekomaidPath()}
                variant={compact ? "text" : "outlined"}
              >
                清除條件
              </Button>
            </Stack>
          </Stack>

          {compact ? (
            <RelatedTagRow tags={tags} />
          ) : (
            <CollapsibleRelatedTags tags={tags} />
          )}

          {search.isError && (
            <Alert severity="error">搜尋發生錯誤，請稍後再試。</Alert>
          )}
          {search.isLoading && (
            <Grid container spacing={2}>
              {Array.from({ length: 8 }).map((_, index) => (
                <Grid key={index} size={{ xs: 6, sm: 4, md: 3 }}>
                  <Skeleton height={280} variant="rounded" />
                </Grid>
              ))}
            </Grid>
          )}
          {!search.isLoading && artworks.length === 0 && !search.isError && (
            <Alert severity="info">沒有符合條件的作品。</Alert>
          )}

          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(auto-fill, minmax(180px, 1fr))",
              },
            }}
          >
            {artworks.map((item) => (
              <ArtworkCard
                key={`${itemSite(item)}-${item.author_id}-${item.artwork_id}`}
                item={item}
              />
            ))}
          </Box>

          {!!search.data && total !== undefined && total > 0 && (
            <EsCursorPagination
              from={search.data.from ?? 0}
              to={search.data.to ?? 0}
              total={total}
              perPage={search.data.per_page}
              sx={compact ? compactPaginationSx : undefined}
              hasPrevious={cursorHistory.length > 0 || !!cursor}
              hasNext={!!search.data.has_next}
              onPrevious={() => {
                const nextHistory = [...cursorHistory];
                const previousCursor = nextHistory.pop() ?? "";
                setCursorHistory(nextHistory);
                navigate(toListPath(toSearchParams(previousCursor)));
              }}
              onNext={() => {
                if (!search.data?.next_cursor) return;
                setCursorHistory([...cursorHistory, cursor]);
                navigate(toListPath(toSearchParams(search.data.next_cursor)));
              }}
            />
          )}
        </Stack>
      </Box>
    </Box>
  );
}

export default function NekomaidPage() {
  const { site, authorId, artworkId } = useParams();
  const isDetail = Boolean(site && authorId && artworkId);

  return (
    <Box sx={{ width: "100%" }}>
      <Stack spacing={3}>
        {isDetail ? (
          <DetailPage
            site={site!}
            authorId={authorId!}
            artworkId={artworkId!}
          />
        ) : (
          <ListPage routeSite={site} routeAuthorId={authorId} />
        )}
      </Stack>
    </Box>
  );
}
