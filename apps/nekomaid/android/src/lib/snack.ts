import { createStore } from "@app/lib/store.ts";

const store = createStore({ message: "", key: 0 });

/** 顯示底部提示（API 錯誤、操作結果）；畫面在 components/SnackHost.tsx */
export function showSnack(message: string) {
  store.set({ message, key: store.get().key + 1 });
}

export function hideSnack() {
  store.set({ ...store.get(), message: "" });
}

export const useSnack = store.use;
