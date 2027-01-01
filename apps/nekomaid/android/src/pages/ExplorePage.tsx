import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Box, IconButton, Stack, Typography } from "@mui/material";
import { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { useNekomaidInfiniteSearch } from "@/apis/nekomaid/search.ts";
import {
  conditionSummary,
  hasConditions,
  searchLimitMessage,
} from "@/components/nekomaid/search/searchConditions.ts";
import { relatedTags, siteLabels } from "@/helpers/nekomaid.ts";
import {
  ArtworkMasonry,
  MasonrySkeleton,
} from "@app/components/ArtworkMasonry.tsx";
import { FilterSheet } from "@app/components/FilterSheet.tsx";
import { ListFilters } from "@app/components/ListFilters.tsx";
import { PullToRefresh } from "@app/components/PullToRefresh.tsx";
import { SearchBar } from "@app/components/SearchBar.tsx";
import { SearchDialog } from "@app/components/SearchDialog.tsx";
import { StatusMessage } from "@app/components/StatusMessage.tsx";
import { TabBar } from "@app/components/TabBar.tsx";
import icon from "@app/icon.webp";
import { resetLists } from "@app/lib/listRefresh.ts";
import {
  effectiveRating,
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
  const [panel, setPanel] = useState<"filter" | "search" | null>(null);
  const closePanel = () => setPanel(null);

  const filters = useMemo(() => filtersFromParams(params), [params]);
  const request = useMemo(
    () => toSearchRequest(filters, showR18, { site, authorId }),
    [authorId, filters, showR18, site],
  );
  const limit = searchLimitMessage(filters);
  const search = useNekomaidInfiniteSearch(request, { enabled: !limit });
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
  const tags = useMemo(
    () =>
      relatedTags(pages?.[0]?.data, [...filters.tags, ...filters.excludeTags]),
    [filters, pages],
  );
  const filterCount = [filters.wallpaper, filters.min_width].filter(
    Boolean,
  ).length;

  const applyFilters = (next: SearchFilters) => {
    closePanel();
    // 換條件就抓最新的，不沿用之前看過的舊列表；從作品頁返回不會走到這裡，捲動位置不受影響
    void resetLists(toSearchRequest(next, showR18, { site, authorId }));
    navigate({ search: filtersToSearch(next) });
  };
  const { fetchNextPage, isFetching } = search;
  const loadMore = useCallback(() => {
    if (!isFetching) void fetchNextPage();
  }, [fetchNextPage, isFetching]);

  const results = () => {
    if (limit)
      return (
        <StatusMessage
          actionLabel="清除條件"
          description={`${limit}拿掉幾個再搜尋。`}
          onAction={() => applyFilters(emptyFilters)}
          title="搜尋條件太多"
        />
      );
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
          description="換個關鍵字或 tag，或減少篩選條件再試一次。"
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
          sx={{ pl: isAuthorPage ? 0.5 : 1.5, pr: 1.5 }}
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
          <SearchBar
            filterCount={filterCount}
            keyword={filters.keyword}
            onFilter={() => setPanel("filter")}
            onSearch={() => setPanel("search")}
          />
        </Stack>
        <ListFilters
          filters={filters}
          fixedSite={isAuthorPage}
          onChange={applyFilters}
          relatedTags={tags}
        />
      </Stack>

      {!limit && (
        <PullToRefresh
          loadedAt={loadedAt}
          onRefresh={refresh}
          refreshing={refreshing}
          targetRef={pageRef}
        />
      )}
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
        {/* 選單上只有 tag 的數量，實際套用了什麼寫在這裡 */}
        {hasConditions(filters) && (
          <Typography
            color="text.secondary"
            sx={{ overflowWrap: "anywhere", pb: 1.25, px: 1.75 }}
            variant="body2"
          >
            {conditionSummary(filters)}
            {!isAuthorPage &&
              pages &&
              ` · 共 ${pages[0].total.toLocaleString()} 件`}
          </Typography>
        )}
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

      <FilterSheet
        filters={filters}
        onApply={applyFilters}
        onClose={closePanel}
        open={panel === "filter"}
      />
      <SearchDialog
        filters={filters}
        onClose={closePanel}
        onSearch={applyFilters}
        open={panel === "search"}
        rating={effectiveRating(filters, showR18)}
      />
      <TabBar />
    </Box>
  );
}
