import type { InfiniteData, QueryFilters } from "@tanstack/react-query";

import { queryClient } from "@app/lib/queryClient.ts";

/** 重抓畫面上正在用的這幾組資料；失敗由 queryClient 統一提示，舊資料留著 */
export const refreshQueries = (...filters: QueryFilters[]) =>
  Promise.all(
    filters.map((filter) =>
      queryClient.refetchQueries({ ...filter, type: "active" }),
    ),
  );

/** 重抓往下捲會一直載入的列表：只留第一頁，不然捲過幾頁就要重抓幾頁 */
export function refreshList(filter: QueryFilters) {
  queryClient.setQueriesData<InfiniteData<unknown>>(
    { ...filter, type: "active" },
    (data) =>
      data && {
        pages: data.pages.slice(0, 1),
        pageParams: data.pageParams.slice(0, 1),
      },
  );
  return refreshQueries(filter);
}
