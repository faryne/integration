import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import {
  fetchMarkedVideos,
  type JoyuVideoMark,
  markedVideosKey,
  type MarkStatus,
  useJoyuMarks,
  useSetMark,
} from "@/apis/av/joyu_marks.ts";

import { useAccount } from "@app/lib/account.ts";
import { canEdit } from "@app/lib/loginGate.ts";

export type MarkKind = MarkStatus;
/** 想看／看過；看過才有評分 1～5，0 是還沒評 */
export type Mark = Omit<JoyuVideoMark, "no">;

// 後端的番號一律小寫
const markNo = (no: string) => no.toLowerCase();

/** 帳號裡的片單，跟 joyu.fyi 網站是同一份 */
export function useMarks() {
  const account = useAccount();
  const query = useJoyuMarks(account?.uid);
  const byNo = useMemo(
    () => new Map(query.data?.map((mark) => [mark.no, mark])),
    [query.data],
  );
  return {
    query,
    locked: account === null,
    marks: query.data ?? [],
    get: (no: string) => byNo.get(markNo(no)),
  };
}

/** 改片單；canSave 要在動作發生時問，沒登入會跳出登入提示 */
export function useSaveMark() {
  const account = useAccount();
  const query = useJoyuMarks(account?.uid);
  const { mutate } = useSetMark();
  return {
    canSave: (action: string) => canEdit(account, query, action),
    /** null 是移出片單 */
    save: (no: string, mark: Mark | null) => {
      if (account) mutate({ uid: account.uid, no: markNo(no), mark });
    },
  };
}

/** 一部片的想看／看過按鈕與評分 */
export function useVideoMark(no: string) {
  const { get, locked } = useMarks();
  const { canSave, save } = useSaveMark();
  const mark = get(no);
  return {
    mark,
    locked,
    toggle: (kind: MarkKind) => {
      if (canSave(kind === "want" ? "加入想看" : "標記看過"))
        save(no, toggled(mark, kind));
    },
    rate: (rating: number) => {
      if (canSave("評分")) save(no, rated(mark, rating));
    },
  };
}

/** 再按一次同一個按鈕就取消 */
export const toggled = (mark: Mark | undefined, status: MarkKind) =>
  mark?.status === status ? null : { status, rating: 0 };

/** 按同一顆星就清掉評分 */
export const rated = (mark: Mark | undefined, rating: number): Mark => ({
  status: "watched",
  rating: mark?.rating === rating ? 0 : rating,
});

/** 片單裡的影片，新加入的在前；active 是片單正在畫面上，藏起來時不用跟著重抓 */
export function useMarkedList(status: MarkKind, active: boolean) {
  const uid = useAccount()?.uid;
  return useInfiniteQuery({
    queryKey: [...markedVideosKey(uid), "app", status],
    queryFn: ({ pageParam }) => fetchMarkedVideos({ status, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.current_page < last.last_page ? last.current_page + 1 : undefined,
    enabled: Boolean(uid) && active,
  });
}
