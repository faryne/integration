import { LoadMore } from "@app/components/LoadMore.tsx";
import { Shelf, Shelves } from "@app/features/shelf/Shelves.tsx";
import { useInfiniteVideos, useVideos } from "@app/lib/queries.ts";
import { refreshList, refreshQueries } from "@app/lib/refresh.ts";
import { type SearchState, videoSearchParams } from "@app/lib/search.ts";

import { ResultsPage } from "./ResultsPage.tsx";

/** 影片搜尋結果：有下條件時先放一排即將發售，接著是已配信的，依月份排成片架、捲到底繼續載入 */
export function VideoResults({ search }: { search: SearchState }) {
  const params = videoSearchParams(search);
  // 換條件時整頁重來，捲動位置才會回到最上面
  const key = JSON.stringify(params);
  const query = useInfiniteVideos(params);
  const soonParams = {
    ...params,
    release: "upcoming",
    sort: "soonest",
  } as const;
  const upcoming = useVideos(
    soonParams,
    // 用番號查時，後端不分有沒有配信都會回，不用再查一次
    Object.keys(params).length > 0 && !params.no,
  );
  const soon = upcoming.data?.data ?? [];
  const total = query.total + (upcoming.data?.total ?? 0);
  // 沒下條件或用番號查時不會查即將發售，isLoading 才不會一直是 true
  const done = query.isSuccess && !upcoming.isLoading;
  return (
    <ResultsPage
      empty={done && total === 0}
      key={key}
      onRefresh={() =>
        Promise.all([
          refreshList({
            queryKey: ["app/videos/infinite", params],
            exact: true,
          }),
          refreshQueries({
            queryKey: ["app/videos", soonParams],
            exact: true,
          }),
        ])
      }
      summary={
        done
          ? [
              `${total.toLocaleString()} 部影片`,
              ...Object.values(search.video).flat(),
            ].join("・")
          : undefined
      }
    >
      {soon.length > 0 && (
        <Shelf id={`search/${key}/soon`} label="即將發售" videos={soon} />
      )}
      <Shelves
        id={`search/${key}`}
        videos={query.videos}
        hasMore={query.hasNextPage}
      />
      <LoadMore query={query} />
    </ResultsPage>
  );
}
