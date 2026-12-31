import { useCallback, useEffect, useRef, useState } from "react";

import {
  nekomaidListKey,
  type NekomaidListRequest,
} from "@/apis/nekomaid/search.ts";
import {
  isListStale,
  refreshList,
  refreshMessage,
} from "@app/lib/listRefresh.ts";
import { showSnack } from "@app/lib/snack.ts";

const atTop = () => window.scrollY <= 0;

/** 探索列表的更新：手動下拉，以及回到 App 時列表太舊就自動更新 */
export function useListRefresh(
  request: NekomaidListRequest,
  loadedAt: number | undefined,
) {
  const key = JSON.stringify(nekomaidListKey(request));
  const [refreshingKey, setRefreshingKey] = useState("");
  /** 畫面上目前的列表；離開頁面或換條件後，還在跑的更新不再提示 */
  const currentKey = useRef("");
  const runningKey = useRef("");

  const run = useCallback(
    async (auto: boolean) => {
      if (runningKey.current === key) return;
      runningKey.current = key;
      setRefreshingKey(key);
      const isCurrent = () => currentKey.current === key;
      try {
        // 自動更新途中如果開始往下看，就不要換掉列表
        const result = await refreshList(
          request,
          () => isCurrent() && (!auto || atTop()),
        );
        if (!result) return;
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
        if (!auto && isCurrent()) showSnack("更新失敗，請檢查網路後再試一次");
      } finally {
        if (runningKey.current === key) runningKey.current = "";
        setRefreshingKey((value) => (value === key ? "" : value));
      }
    },
    [key, request],
  );

  useEffect(() => {
    currentKey.current = key;
    return () => {
      currentKey.current = "";
    };
  }, [key]);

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
    refreshing: refreshingKey === key,
    refresh: useCallback(() => void run(false), [run]),
  };
}
