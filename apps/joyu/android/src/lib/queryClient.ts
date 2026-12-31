import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { apiErrorMessage } from "@/helpers/apiError.ts";

import { showSnack } from "@app/lib/snack.ts";

const minute = 60_000;

export const queryClient = new QueryClient({
  // 所有 API 錯誤統一用底部提示通知，各頁不用自己處理
  queryCache: new QueryCache({
    onError: () => showSnack("載入失敗，請檢查網路後再試一次"),
  }),
  mutationCache: new MutationCache({
    onError: (error) =>
      showSnack(apiErrorMessage(error, "送出失敗，請稍後再試")),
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
