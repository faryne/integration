import {
  type FollowKind,
  type JoyuFollow,
  type JoyuFollowItem,
  useJoyuFeed,
  useJoyuFollows,
  useToggleFollow,
} from "@/apis/av/joyu_me.ts";
import type { VideoSearchRequest } from "@/apis/av/video_search.ts";
import type { Actress } from "@/types/av.ts";

import { useAccount } from "@app/lib/account.ts";
import { canEdit } from "@app/lib/loginGate.ts";

/** 列表、抽屜裡認得出是哪一位的最少資料；同名女優靠 domain＋aid 分開 */
export type ActressSummary = Pick<
  Actress,
  "name" | "domain" | "aid" | "photo"
> &
  Partial<Actress>;

/** 追蹤類型的名稱，跟網站一致 */
export const followKindLabels: Record<FollowKind, string> = {
  actress: "女優",
  maker: "發售商",
  label: "品牌",
  series: "系列",
  director: "監督",
  tag: "標籤",
  search: "搜尋條件",
};

/** 追蹤頁往前看幾天的新片（後端只收 7、14、30） */
export const FEED_DAYS = 30;

export const actressKey = (actress: Pick<Actress, "domain" | "aid">) =>
  `${actress.domain}:${actress.aid}`;

/** 追蹤按鈕的狀態與動作；追蹤存在帳號裡，跟 joyu.fyi 網站是同一份 */
export function useFollow({ kind, value }: JoyuFollow) {
  const account = useAccount();
  const follows = useJoyuFollows(account?.uid);
  const { mutate } = useToggleFollow();
  const following = Boolean(
    follows.data?.some((item) => item.kind === kind && item.value === value),
  );
  return {
    following,
    locked: account === null,
    toggle: () => {
      if (canEdit(account, follows, `追蹤${followKindLabels[kind]}`))
        mutate({
          uid: account.uid,
          follow: { kind, value },
          on: !following,
        });
    },
  };
}

/** 帳號裡的全部追蹤與最近的新片 */
export const useFollowFeed = () => useJoyuFeed(useAccount()?.uid, FEED_DAYS);

const SINGLE_KEYS = ["keyword", "xcity_id", "manual_id", "dmm_id"];

/** 一筆追蹤對應的影片條件，由後端給的網址參數轉回來 */
export function followVideos({ search_query }: JoyuFollowItem) {
  const query = new URLSearchParams(search_query);
  return Object.fromEntries(
    [...new Set(query.keys())].map((key) => [
      key,
      SINGLE_KEYS.includes(key) ? query.get(key) : query.getAll(key),
    ]),
  ) as Omit<VideoSearchRequest, "page">;
}
