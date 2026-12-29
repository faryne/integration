import { QueryCache, QueryClient } from "@tanstack/react-query";

import { showSnack } from "@app/lib/snack.ts";

const minute = 60_000;

export const queryClient = new QueryClient({
  // 所有 API 錯誤統一用底部提示通知，各頁不用自己處理
  queryCache: new QueryCache({
    onError: (_error, { queryKey }) =>
      showSnack(
        queryKey[0] === "library"
          ? "讀不到收藏"
          : "載入失敗，請檢查網路後再試一次",
      ),
  }),
  defaultOptions: {
    queries: {
      gcTime: 30 * minute,
      // 斷線時直接回報錯誤，不要停在載入中等網路恢復
      networkMode: "always",
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * minute,
    },
  },
});

// 收藏在手機裡，只有自己會改；改完由 lib/library/useLibrary.ts 通知重讀
queryClient.setQueryDefaults(["library"], {
  retry: false,
  staleTime: Infinity,
});

// 列表返回時不能自動重抓：已載入好幾頁時會全部重打一次，而且內容位移後捲動位置就對不上。
// 要看新作品時再按一次「探索」分頁（見 TabBar）
queryClient.setQueryDefaults(["nekomaid", "infinite-search"], {
  staleTime: Infinity,
});
