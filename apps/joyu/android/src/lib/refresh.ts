import {
  type InfiniteData,
  onlineManager,
  type QueryFilters,
} from "@tanstack/react-query";

import { listsKey, marksKey } from "@/apis/av/joyu_marks.ts";
import { feedKey, followsKey } from "@/apis/av/joyu_me.ts";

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

/**
 * 等這個帳號正在送出的修改（想看、追蹤、片單）做完：先重抓會拿到還沒改的舊資料，蓋掉剛按的。
 * 斷線時修改會停著等網路，那就不等，讓重抓照常回報失敗
 */
function accountSaved(uid: string) {
  const cache = queryClient.getMutationCache();
  const done = () =>
    !onlineManager.isOnline() ||
    !cache.find({
      status: "pending",
      predicate: ({ state }) =>
        (state.variables as { uid?: string } | undefined)?.uid === uid,
    });
  return new Promise<void>((resolve) => {
    const check = () => {
      if (!done()) return;
      stop.forEach((unsubscribe) => unsubscribe());
      resolve();
    };
    const stop = [cache.subscribe(check), onlineManager.subscribe(check)];
    check();
  });
}

/** 全站的書籤、愛心照這份輕量清單畫，沒有畫面在用時也要換新，不然之後打開影片會照舊資料改 */
const refreshStatus = (queryKey: QueryFilters["queryKey"]) =>
  queryClient.refetchQueries({ queryKey, type: "all" });

/** 片單分頁：片單，加上想看／看過與評分的狀態 */
export async function refreshMarks(uid?: string) {
  if (!uid) return;
  await accountSaved(uid);
  await Promise.all([
    refreshStatus(marksKey(uid)),
    refreshQueries({ queryKey: listsKey(uid) }),
  ]);
  // 沒在畫面上的（之前打開過的影片放在哪些片單）丟掉，下次用到再抓；重抓完之前不能改
  queryClient.removeQueries({ queryKey: listsKey(uid), type: "inactive" });
}

/** 追蹤分頁：追蹤與各自的新片，加上愛心的狀態 */
export async function refreshFollows(uid?: string) {
  if (!uid) return;
  await accountSaved(uid);
  await Promise.all([
    refreshStatus(followsKey(uid)),
    refreshQueries({ queryKey: feedKey(uid) }, { queryKey: ["app/videos"] }),
  ]);
}
