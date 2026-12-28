import { createStore } from "@app/lib/store.ts";

export type ReadingMode = "horizontal" | "vertical";

export interface AppSettings {
  /** 顯示 R18 作品；要先確認年滿 18 歲才能打開 */
  showR18: boolean;
  /** 行動網路只載縮圖，點了才載原圖 */
  saveMobileData: boolean;
  /** 漫畫閱讀方向 */
  readingMode: ReadingMode;
}

const storageKey = "nekomaid.app.settings";
const defaults: AppSettings = {
  showR18: false,
  saveMobileData: true,
  readingMode: "horizontal",
};

function readStored(): AppSettings {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(storageKey) ?? "{}"),
    };
  } catch {
    return defaults;
  }
}

const store = createStore(readStored());

// 設定只存在手機，不會上傳
export const useSettings = store.use;

export function updateSettings(patch: Partial<AppSettings>) {
  const next = { ...store.get(), ...patch };
  localStorage.setItem(storageKey, JSON.stringify(next));
  store.set(next);
}
