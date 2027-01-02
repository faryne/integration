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
import { useEffect, useRef, useState } from "react";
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
import { CompactSearch } from "@/components/nekomaid/CompactSearch.tsx";
import { ListHeading } from "@/components/nekomaid/ListHeading.tsx";
import { RelatedTagList } from "@/components/nekomaid/RelatedTagList.tsx";
import { nekomaidViewerTone } from "@/components/nekomaid/nekomaidTheme.ts";
import {
  FollowAuthorButton,
  FollowTagButton,
} from "@/components/nekomaid/account/FavoriteButtons.tsx";
import { NekomaidBreadcrumb } from "@/components/nekomaid/NekomaidBreadcrumb.tsx";
import { SearchPanel } from "@/components/nekomaid/SearchPanel.tsx";
import {
  conditionsToRequest,
  conditionSummary,
  hasConditions,
  searchLimitMessage,
  withTag,
} from "@/components/nekomaid/search/searchConditions.ts";
import {
  activeFilters,
  emptySearch,
} from "@/components/nekomaid/searchForm.ts";
import { useListSearch } from "@/components/nekomaid/useListSearch.ts";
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
  relatedTags,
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
  const r18Confirmed = useR18Confirmed();
  // 還沒確認年齡時只推薦全年齡的作品，才不會一整排都是模糊的圖
  const detail = useNekomaidArtworkDetail(site, authorId, artworkId, {
    recommendationRating: r18Confirmed ? "" : "2",
  });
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
  const recommendations = detail.data?.recommendations ?? [];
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
    return isNekomaidSite() ? (
      <Box sx={{ minHeight: "100vh" }}>
        <Skeleton height={420} variant="rounded" />
      </Box>
    ) : (
      <Skeleton height={420} variant="rounded" />
    );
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

/** 一進頁面就看得到的卡片數：電腦版第一排最多 6 張左右 */
const priorityCards = 6;
const skeletonCards = 12;

/** neko.maid.tw 載入中的卡片：大小跟 ArtworkCard 一樣 */
function ArtworkCardSkeleton() {
  return (
    <Box>
      <Skeleton
        sx={{ aspectRatio: "3 / 4", height: "auto" }}
        variant="rounded"
      />
      <Box sx={{ p: 1.5 }}>
        <Skeleton variant="text" />
        <Skeleton variant="text" width="60%" />
      </Box>
    </Box>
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
  const { value: searchValue, listPath, search: applySearch } = useListSearch();
  const { site, rating, type, wallpaper, minWidth } = searchValue;
  const conditions = conditionsToRequest(searchValue);
  const cursor = query.get("cursor") ?? "";
  const [cursorHistory, setCursorHistory] = useState<string[]>([]);
  const limit = searchLimitMessage(searchValue);
  const search = useNekomaidSearch(
    {
      site: routeSite,
      authorId: routeAuthorId,
      ...conditions,
      sites: site,
      rating,
      type,
      wallpaper,
      min_width: minWidth,
      cursor,
    },
    { enabled: !limit },
  );
  const loadingCards =
    isNekomaidSite() &&
    search.isLoading &&
    Array.from({ length: skeletonCards }, (_, index) => (
      <ArtworkCardSkeleton key={index} />
    ));
  const payload = search.data?.data;
  const artworks = payload?.artworks ?? payload?.items ?? [];
  const total = search.data?.total;
  const author = payload?.author;
  // neko.maid.tw 不列出已經在條件裡的 tag
  const tags = relatedTags(
    payload,
    isNekomaidSite() ? [...conditions.tags, ...conditions.exclude_tags] : [],
  );
  // 只搜尋一個 tag 時可以收藏它
  const followableTag =
    conditions.tags.length === 1 && !conditions.exclude_tags.length
      ? conditions.tags[0]
      : "";
  const summary = conditionSummary(searchValue);
  const followButtons = (
    <>
      {routeSite && routeAuthorId && (
        <FollowAuthorButton authorId={routeAuthorId} site={routeSite} />
      )}
      {followableTag && <FollowTagButton tag={followableTag} />}
    </>
  );

  useTitle("難以名狀的抓圖器", {
    path: routeAuthorId
      ? nekomaidTargetPath(routeSite ?? "", routeAuthorId)
      : nekomaidPath(),
  });

  // 側邊欄排到結果下面的寬度：搜尋條件改放最上面、可以收合
  // 查詢條件寫成字串：faryne.dev/nekomaid 沒有主題，用函式取斷點會拿到 null
  const wide = useMediaQuery("(min-width:1200px)", { noSsr: true });
  const compact = isNekomaidSite() && !wide;
  // 搜尋框、App 與捐款在 header（見 HeaderSearch、HeaderTools），左側只放相關 tag
  const integrated = isNekomaidSite() && wide;
  // 在目前的條件上再加一個
  const tagPath = (tag: string, state: "include" | "exclude") =>
    listPath(withTag(searchValue, tag, state));

  useEffect(() => {
    // 從 header 或相關 tag 換條件會回到第一頁，之前的翻頁紀錄就不能用了
    if (!cursor) setCursorHistory([]);
  }, [cursor]);

  return (
    <Box
      sx={{
        display: "grid",
        gap: 3,
        gridTemplateColumns: {
          xs: "1fr",
          lg: `${integrated ? 232 : 320}px minmax(0, 1fr)`,
        },
      }}
    >
      <Box sx={{ order: { xs: 2, lg: 1 } }}>
        <Box sx={{ position: { md: "sticky" }, top: 24 }}>
          {integrated ? (
            <RelatedTagList tagPath={tagPath} tags={tags} />
          ) : (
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
          )}
        </Box>
      </Box>
      <Box sx={{ minWidth: 0, order: { xs: 1, lg: 2 } }}>
        <Stack spacing={compact ? 1.5 : 2.5}>
          {isNekomaidSite() && isAndroidUserAgent() && <AppBanner />}
          {compact && (
            <CompactSearch
              fixedSite={Boolean(routeSite)}
              onSearch={applySearch}
              relatedTags={tags}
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

          {integrated ? (
            <ListHeading
              authorName={author?.nickname}
              follow={followButtons}
              onSearch={applySearch}
              total={total}
              value={searchValue}
            />
          ) : compact ? (
            <Stack
              alignItems="center"
              direction="row"
              flexWrap="wrap"
              justifyContent="space-between"
              spacing={1}
              useFlexGap
            >
              {/* 分級、來源、型態看上面的選單，這裡只寫關鍵字與 tag */}
              <Typography
                color="text.secondary"
                sx={{ minWidth: 0, overflowWrap: "anywhere" }}
                variant="body2"
              >
                {[
                  author?.nickname && `${author.nickname} 的作品`,
                  summary,
                  typeof total === "number"
                    ? `共 ${total.toLocaleString()} 件`
                    : !limit && "讀取中",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Typography>
              <Stack alignItems="center" direction="row" spacing={1}>
                {followButtons}
                {(hasConditions(searchValue) ||
                  activeFilters(searchValue).length > 0) && (
                  <Button
                    onClick={() => applySearch(emptySearch)}
                    sx={{ px: 1 }}
                  >
                    全部清除
                  </Button>
                )}
              </Stack>
            </Stack>
          ) : (
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              spacing={1.5}
            >
              <Box>
                <Typography fontWeight={900} variant="h5">
                  搜尋結果
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {author?.nickname
                    ? `${author.nickname} 的作品`
                    : typeof total === "number"
                      ? `共 ${total.toLocaleString()} 筆資料`
                      : !limit && "讀取中"}
                </Typography>
              </Box>
              <Stack alignItems="flex-start" direction="row" spacing={1}>
                {followButtons}
                <Button
                  component={RouterLink}
                  to={nekomaidPath()}
                  variant="outlined"
                >
                  清除條件
                </Button>
              </Stack>
            </Stack>
          )}

          {!isNekomaidSite() && <CollapsibleRelatedTags tags={tags} />}

          {limit && <Alert severity="warning">{limit}拿掉幾個再搜尋。</Alert>}
          {search.isError && (
            <Alert severity="error">搜尋發生錯誤，請稍後再試。</Alert>
          )}
          {search.isLoading && !isNekomaidSite() && (
            <Grid container spacing={2}>
              {Array.from({ length: 8 }).map((_, index) => (
                <Grid key={index} size={{ xs: 6, sm: 4, md: 3 }}>
                  <Skeleton height={280} variant="rounded" />
                </Grid>
              ))}
            </Grid>
          )}
          {!limit &&
            !search.isLoading &&
            artworks.length === 0 &&
            !search.isError && (
              <Alert severity="info">沒有符合條件的作品。</Alert>
            )}

          <Box
            sx={{
              // 載入中就把頁尾擋在畫面外，作品出來時才不會跳動
              ...(loadingCards && { minHeight: "100vh" }),
              alignContent: "start",
              display: "grid",
              gap: 2,
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(auto-fill, minmax(180px, 1fr))",
              },
            }}
          >
            {artworks.map((item, index) => (
              <ArtworkCard
                key={`${itemSite(item)}-${item.author_id}-${item.artwork_id}`}
                item={item}
                priority={isNekomaidSite() && index < priorityCards}
              />
            ))}
            {loadingCards}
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
                navigate(listPath(searchValue, previousCursor));
              }}
              onNext={() => {
                if (!search.data?.next_cursor) return;
                setCursorHistory([...cursorHistory, cursor]);
                navigate(listPath(searchValue, search.data.next_cursor));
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
