import { createStore } from "@app/lib/store.ts";

interface SnackAction {
  label: string;
  onClick: () => void;
}

interface Snack {
  message: string;
  action?: SnackAction;
  key: number;
}

const store = createStore<Snack>({ message: "", key: 0 });

/** 顯示底部提示（API 錯誤、操作結果），右邊可以多一個按鈕；畫面在 components/SnackHost.tsx */
export function showSnack(message: string, action?: SnackAction) {
  store.set({ message, action, key: store.get().key + 1 });
}

export function hideSnack() {
  store.set({ ...store.get(), message: "" });
}

/** 離開頁面時收掉還帶著按鈕的提示，按鈕只對原本那一頁有用 */
export function hideSnackAction() {
  if (store.get().action) hideSnack();
}

export const useSnack = store.use;
