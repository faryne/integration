import type { Account } from "@app/lib/account.ts";
import { showSnack } from "@app/lib/snack.ts";
import { createStore } from "@app/lib/store.ts";

/** 還沒登入就按下的動作，例如「追蹤女優」；空字串是沒有在問。畫面在 components/LoginPrompt.tsx */
const store = createStore("");
export const useLoginAsk = store.use;
export const askLogin = (action: string) => store.set(action);
export const closeLoginAsk = () => store.set("");

/**
 * 能不能改帳號裡的清單：沒登入就跳出登入提示；
 * 清單還沒讀到時先擋下來，免得不知道原本的狀態就蓋掉
 */
export function canEdit(
  account: Account | null | undefined,
  list: { data?: unknown; refetch: () => unknown },
  action: string,
): account is Account {
  if (account === null) {
    askLogin(action);
    return false;
  }
  if (account && list.data) return true;
  if (account) void list.refetch();
  showSnack("還在載入你的帳號資料，請稍後再試");
  return false;
}
