import { useCallback, useEffect, useRef, useState } from "react";

import {
  nekomaidListKey,
  type NekomaidListRequest,
} from "@/apis/nekomaid/search.ts";
import {
  isListStale,
  refreshList,
  refreshMessage,
  useListGeneration,
} from "@app/lib/listRefresh.ts";
import { showSnack } from "@app/lib/snack.ts";

const atTop = () => window.scrollY <= 0;

/** 探索列表的更新：手動下拉，以及回到 App 時列表太舊就自動更新 */
export function useListRefresh(
  request: NekomaidListRequest,
  loadedAt: number | undefined,
) {
  const key = JSON.stringify(nekomaidListKey(request));
  const generation = useListGeneration();
  const [refreshing, setRefreshing] = useState(false);
  /** 進行中的更新；離開頁面、換條件或重新載入就作廢，之後換回同一個條件也不會恢復 */
  const running = useRef<AbortController>(null);

  const run = useCallback(
    async (auto: boolean) => {
      if (running.current) return;
      const controller = new AbortController();
      const { signal } = controller;
      running.current = controller;
      setRefreshing(true);
      try {
        // 自動更新途中如果開始往下看，就不要換掉列表
        const result = await refreshList(
          request,
          () => !signal.aborted && (!auto || atTop()),
        );
        if (!result || signal.aborted) return;
        if (!auto) window.scrollTo({ top: 0 });
        if (!auto || result.newCount)
          showSnack(
            refreshMessage(
              result.newCount,
              result.pageSize,
              Boolean(request.wallpaper),
            ),
          );
      } catch {
        // 自動更新不是使用者要求的，失敗時不打擾；下拉仍看得到上次更新時間
        if (!auto && !signal.aborted)
          showSnack("更新失敗，請檢查網路後再試一次");
      } finally {
        // 作廢的更新晚結束時，不能動到後來開始的更新
        if (running.current === controller) {
          running.current = null;
          setRefreshing(false);
        }
      }
    },
    [request],
  );

  // 要放在下面的自動更新之前：換條件或重新載入時先作廢舊的，才能開始新的
  useEffect(
    () => () => {
      running.current?.abort();
      running.current = null;
      setRefreshing(false);
    },
    [generation, key],
  );

  useEffect(() => {
    const refreshIfStale = () => {
      if (
        document.visibilityState === "visible" &&
        atTop() &&
        isListStale(loadedAt)
      )
        void run(true);
    };
    refreshIfStale();
    document.addEventListener("visibilitychange", refreshIfStale);
    return () =>
      document.removeEventListener("visibilitychange", refreshIfStale);
  }, [loadedAt, run]);

  return {
    refreshing,
    refresh: useCallback(() => void run(false), [run]),
  };
}
