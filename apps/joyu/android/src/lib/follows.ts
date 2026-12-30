import type { Actress } from "@/types/av.ts";

import { showSaveError } from "@app/lib/snack.ts";
import { createSavedStore } from "@app/lib/store.ts";

/** 列表、抽屜裡認得出是哪一位的最少資料；同名女優靠 domain＋aid 分開 */
export type ActressSummary = Pick<
  Actress,
  "name" | "domain" | "aid" | "photo"
> &
  Partial<Actress>;

export type Follow = Pick<Actress, "name" | "domain" | "aid" | "photo">;

type Follows = Record<string, Follow | undefined>;

// 追蹤只存在手機
const store = createSavedStore<Follows>("joyu.follows", {}, showSaveError);

export const useFollows = store.use;

export const actressKey = (actress: Pick<Actress, "domain" | "aid">) =>
  `${actress.domain}:${actress.aid}`;

export const listFollows = (follows: Follows) =>
  Object.values(follows).filter((follow) => follow !== undefined);

export function toggleFollow({ name, domain, aid, photo }: ActressSummary) {
  store.update((current) => {
    const next = { ...current };
    const key = actressKey({ domain, aid });
    if (next[key]) delete next[key];
    else next[key] = { name, domain, aid, photo };
    return next;
  });
}
