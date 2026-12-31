import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { joyuApi } from "@/apis/av/joyu_me.ts";
import { listsKey } from "@/apis/av/joyu_marks.ts";
import type { Video } from "@/types/av.ts";

// joyu.fyi 片單頁：內建的想看、看過，加上自己建的片單（/joyu/me/lists，要帶 token）。
// 順序與前三部都由後端決定；一開始只拿前三部，展開才一批一批拿

/** 展開時一批幾部，跟後端 joyuShelfPageSize 一致 */
export const SHELF_PAGE_SIZE = 24;
/** 自己建的片單名稱最多幾個字 */
export const LIST_NAME_MAX = 30;

export interface ShelfItem {
  no: string;
  /** 自己放到前排的（最多三部）；內建片單一律是 false */
  pinned: boolean;
  // 影片已經不在索引裡時是 null
  video: Video | null;
}

export interface JoyuShelf {
  /** 內建的是 want、watched，自己建的是數字 */
  id: string;
  name: string;
  total: number;
  /** 前三部 */
  items: ShelfItem[];
}

interface ShelfPage {
  total: number;
  items: ShelfItem[];
}

/** 內建的不能改名、刪除，內容跟著想看／看過走 */
export const isOwnList = ({ id }: Pick<JoyuShelf, "id">) =>
  id !== "want" && id !== "watched";

const itemPath = (id: string, no: string) =>
  `/lists/${id}/videos/${encodeURIComponent(no.toLowerCase())}`;
const listsOfKey = (uid: string | undefined, no: string) => [
  ...listsKey(uid),
  "of",
  no.toLowerCase(),
];

/** 全部片單的部數與前三部 */
export function useShelves(uid: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...listsKey(uid), "shelves"],
    queryFn: () => joyuApi<JoyuShelf[]>("GET", "/lists", { uid }),
    enabled: !!uid && enabled,
  });
}

/** 一個片單從第 from 部之後的影片，一次一批 */
export function useShelfVideos(
  uid: string | undefined,
  id: string,
  from: number,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: [...listsKey(uid), "videos", id, from],
    queryFn: ({ pageParam }) =>
      joyuApi<ShelfPage>("GET", `/lists/${id}/videos`, {
        params: { offset: pageParam },
        uid,
      }),
    initialPageParam: from,
    getNextPageParam: (last, _pages, offset) => {
      const next = offset + last.items.length;
      return last.items.length > 0 && next < last.total ? next : undefined;
    },
    enabled: !!uid && enabled,
  });
}

/** 這部片在自己建的哪些片單裡（片單 ID） */
export function useListsOf(uid: string | undefined, no: string) {
  return useQuery({
    queryKey: listsOfKey(uid, no),
    queryFn: () =>
      joyuApi<string[]>(
        "GET",
        `/videos/${encodeURIComponent(no.toLowerCase())}/lists`,
        { uid },
      ),
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
  });
}

/** 改片單的共同設定：依序送出，成功或失敗都重抓 */
function useListMutation<V extends { uid: string }, R>(
  mutationFn: (variables: V) => Promise<R>,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    scope: { id: "joyu-lists" },
    onSettled: (_data, _error, { uid }) =>
      qc.invalidateQueries({ queryKey: listsKey(uid) }),
  });
}

/** 建立片單，回傳 ID；no 有值就順便放進去 */
export const useCreateList = () =>
  useListMutation(
    ({ uid, ...data }: { uid: string; name: string; no?: string }) =>
      joyuApi<string>("POST", "/lists", { data, uid }),
  );

export const useRenameList = () =>
  useListMutation(
    ({ uid, id, name }: { uid: string; id: string; name: string }) =>
      joyuApi<null>("PUT", `/lists/${id}`, { data: { name }, uid }),
  );

export const useDeleteList = () =>
  useListMutation(({ uid, id }: { uid: string; id: string }) =>
    joyuApi<null>("DELETE", `/lists/${id}`, { uid }),
  );

/** 放到前排或拿下來 */
export const usePinListVideo = () =>
  useListMutation(
    (item: { uid: string; id: string; no: string; pinned: boolean }) =>
      joyuApi<null>("PUT", `${itemPath(item.id, item.no)}/pin`, {
        data: { pinned: item.pinned },
        uid: item.uid,
      }),
  );

/** 放進片單或拿出來；勾選狀態先改，失敗退回 */
export function useSetListVideo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (item: { uid: string; id: string; no: string; on: boolean }) =>
      joyuApi<null>(item.on ? "PUT" : "DELETE", itemPath(item.id, item.no), {
        uid: item.uid,
      }),
    scope: { id: "joyu-lists" },
    onMutate: async ({ uid, id, no, on }) => {
      const key = listsOfKey(uid, no);
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<string[]>(key, (ids) => {
        const rest = ids?.filter((other) => other !== id);
        return rest && on ? [...rest, id] : rest;
      });
    },
    // 只退回這一個，免得蓋掉後面又按的
    onError: (_error, { uid, id, no, on }) =>
      qc.setQueryData<string[]>(listsOfKey(uid, no), (ids) => {
        const rest = ids?.filter((other) => other !== id);
        return rest && !on ? [...rest, id] : rest;
      }),
    onSettled: (_data, _error, { uid }) =>
      qc.invalidateQueries({ queryKey: listsKey(uid) }),
  });
}
