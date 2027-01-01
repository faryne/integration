import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SearchIcon from "@mui/icons-material/Search";
import TuneIcon from "@mui/icons-material/Tune";
import {
  Badge,
  Box,
  ButtonBase,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { useNekomaidInfiniteSearch } from "@/apis/nekomaid/search.ts";
import { relatedTags, siteLabels } from "@/helpers/nekomaid.ts";
import {
  ArtworkMasonry,
  MasonrySkeleton,
} from "@app/components/ArtworkMasonry.tsx";
import { PullToRefresh } from "@app/components/PullToRefresh.tsx";
import { QuickFilters } from "@app/components/QuickFilters.tsx";
import { RelatedTags } from "@app/components/RelatedTags.tsx";
import { SearchSheet } from "@app/components/SearchSheet.tsx";
import { StatusMessage } from "@app/components/StatusMessage.tsx";
import { TabBar } from "@app/components/TabBar.tsx";
import icon from "@app/icon.webp";
import { resetLists } from "@app/lib/listRefresh.ts";
import {
  emptyFilters,
  filtersFromParams,
  filtersToSearch,
  type SearchFilters,
  toSearchRequest,
} from "@app/lib/searchFilters.ts";
import { useSettings } from "@app/lib/settings.ts";
import { useListRefresh } from "@app/lib/useListRefresh.ts";

/** 探索與搜尋結果；網址帶來源站與畫師時就是該畫師的作品列表 */
export function ExplorePage() {
  const { site, authorId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { showR18 } = useSettings();
  const [sheetOpen, setSheetOpen] = useState(false);

  const filters = useMemo(() => filtersFromParams(params), [params]);
  const request = useMemo(
    () => toSearchRequest(filters, showR18, { site, authorId }),
    [authorId, filters, showR18, site],
  );
  const search = useNekomaidInfiniteSearch(request);
  const pages = search.data?.pages;
  const loadedAt = pages?.[0]?.loaded_at;
  const { refreshing, refresh } = useListRefresh(request, loadedAt);
  const pageRef = useRef<HTMLDivElement>(null);
  const items = useMemo(
    () => pages?.flatMap((page) => page.data.artworks ?? []) ?? [],
    [pages],
  );
  const authorName = pages?.[0]?.data.author?.nickname;
  const isAuthorPage = Boolean(site && authorId);
  // 首頁沒有條件時，相關 tag 只是全站的熱門標籤，不顯示
  const showTags = Boolean(filters.tag || isAuthorPage);
  const tags = useMemo(
    () => (showTags ? relatedTags(pages?.[0]?.data, filters.tag) : []),
    [filters.tag, pages, showTags],
  );
  const activeCount = Object.values(filters).filter(Boolean).length;

  const applyFilters = (next: SearchFilters) => {
    setSheetOpen(false);
    // 換條件就抓最新的，不沿用之前看過的舊列表；從作品頁返回不會走到這裡，捲動位置不受影響
    void resetLists(toSearchRequest(next, showR18, { site, authorId }));
    navigate({ search: filtersToSearch(next) });
  };
  const { fetchNextPage, isFetching } = search;
  const loadMore = useCallback(() => {
    if (!isFetching) void fetchNextPage();
  }, [fetchNextPage, isFetching]);

  const results = () => {
    if (search.isPending) return <MasonrySkeleton />;
    if (search.isError && !items.length)
      return (
        <StatusMessage
          actionLabel="重新載入"
          description="請檢查網路連線後再試一次。"
          onAction={() => void search.refetch()}
          title="讀不到作品"
        />
      );
    if (!items.length)
      return (
        <StatusMessage
          actionLabel="清除條件"
          description="換個標籤，或減少篩選條件再試一次。"
          onAction={() => applyFilters(emptyFilters)}
          title="沒有符合的作品"
        />
      );
    return (
      <ArtworkMasonry
        // 下一頁失敗時停止自動載入，改由下面的按鈕重試，避免一直重打 API
        canLoadMore={search.hasNextPage && !search.isFetchNextPageError}
        items={items}
        loadingMore={search.isFetchingNextPage}
        onLoadMore={loadMore}
      />
    );
  };

  return (
    <Box ref={pageRef} sx={{ pb: "var(--tab-bar-height)" }}>
      <Stack
        component="header"
        spacing={1.5}
        sx={{
          bgcolor: "background.default",
          pb: 1.5,
          position: "sticky",
          pt: "calc(12px + var(--safe-top))",
          top: 0,
          zIndex: 1,
        }}
      >
        <Stack
          alignItems="center"
          direction="row"
          spacing={1}
          sx={{ pl: 1.5, pr: 0.5 }}
        >
          {isAuthorPage ? (
            <IconButton aria-label="返回" onClick={() => navigate(-1)}>
              <ArrowBackIcon />
            </IconButton>
          ) : (
            <Box
              alt="難以名狀的抓圖器"
              component="img"
              src={icon}
              sx={{ borderRadius: 3.5, height: 44, width: 44 }}
            />
          )}
          <ButtonBase
            onClick={() => setSheetOpen(true)}
            sx={{
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: 6,
              color: filters.tag ? "text.primary" : "text.secondary",
              flex: 1,
              fontSize: 15,
              gap: 1,
              height: 48,
              justifyContent: "flex-start",
              minWidth: 0,
              px: 2,
            }}
          >
            <SearchIcon fontSize="small" />
            <Box
              component="span"
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {filters.tag || "搜尋標籤"}
            </Box>
          </ButtonBase>
          <IconButton aria-label="篩選條件" onClick={() => setSheetOpen(true)}>
            <Badge badgeContent={activeCount} color="primary">
              <TuneIcon />
            </Badge>
          </IconButton>
        </Stack>
        <QuickFilters
          filters={filters}
          fixedSite={isAuthorPage}
          onChange={applyFilters}
        />
      </Stack>

      <PullToRefresh
        loadedAt={loadedAt}
        onRefresh={refresh}
        refreshing={refreshing}
        targetRef={pageRef}
      />
      <Box component="main">
        {isAuthorPage && (
          <Box sx={{ pb: 1.5, px: 2 }}>
            <Typography component="h1" fontWeight={900} variant="h6">
              {authorName || `作者 ${authorId}`}
            </Typography>
            <Typography color="text.secondary" variant="body2">
              {siteLabels[site!] ?? site}
              {pages && ` · ${pages[0].total.toLocaleString()} 件作品`}
            </Typography>
          </Box>
        )}
        <RelatedTags
          // 換條件後重建，從第一個 tag 開始看
          key={filters.tag}
          // 只換 tag，其他條件保留
          onSelect={(tag) => applyFilters({ ...filters, tag })}
          tags={tags}
        />
        {results()}
        {search.isFetchNextPageError && (
          <StatusMessage
            actionLabel="繼續載入"
            description="下一頁沒有載入成功。"
            onAction={() => void fetchNextPage()}
            title="載入中斷"
          />
        )}
      </Box>

      <SearchSheet
        filters={filters}
        fixedSite={isAuthorPage}
        onClose={() => setSheetOpen(false)}
        onSearch={applyFilters}
        open={sheetOpen}
      />
      <TabBar />
    </Box>
  );
}
