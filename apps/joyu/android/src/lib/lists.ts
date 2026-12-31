import {
  type ShelfItem,
  useListsOf,
  useSetListVideo,
} from "@/apis/av/joyu_lists.ts";
import type { Video } from "@/types/av.ts";

import { useAccount } from "@app/lib/account.ts";
import { canEdit } from "@app/lib/loginGate.ts";

/** 資料已經不在的片只剩番號：做成一部只有片名的片，仍然打得開，也就能移出片單 */
export const videoOf = ({ no, video }: ShelfItem): Video =>
  video ?? {
    url: "",
    no,
    vod_date: "",
    thumb: "",
    title: `${no.toUpperCase()}（找不到資料）`,
    labels: [],
    makers: [],
    directors: [],
    series: [],
    actresses: [],
    is_orphan: true,
    tags: [],
    images: [],
  };

/** 展開後載入的影片；重抓到一半時可能跟前三部或彼此重複，只留第一次出現的 */
export function restItems(front: ShelfItem[], pages: ShelfItem[][] = []) {
  const seen = new Set(front.map(({ no }) => no));
  return pages.flat().filter(({ no }) => {
    if (seen.has(no)) return false;
    seen.add(no);
    return true;
  });
}

/** 一部片放在哪些自己建的片單裡 */
export function useVideoLists(no: string) {
  const account = useAccount();
  const query = useListsOf(account?.uid, no);
  const { mutate } = useSetListVideo();
  const ids = query.data ?? [];
  return {
    ids,
    locked: account === null,
    /** 沒登入會跳出登入提示 */
    canChange: () => canEdit(account, query, "放進片單"),
    toggle: (id: string) => {
      if (account) mutate({ uid: account.uid, id, no, on: !ids.includes(id) });
    },
  };
}
