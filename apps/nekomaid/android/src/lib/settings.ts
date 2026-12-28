import { createStore } from "@app/lib/store.ts";

/** 左開：下一頁在右邊；右開：下一頁在左邊（日本漫畫的方向）；vertical：直向連續捲動 */
export type ReadingMode = "ltr" | "rtl" | "vertical";

export const readingModeOptions: { label: string; value: ReadingMode }[] = [
  { label: "左開", value: "ltr" },
  { label: "右開", value: "rtl" },
  { label: "直向捲動", value: "vertical" },
];

export interface AppSettings {
  /** 顯示 R18 作品；要先確認年滿 18 歲才能打開 */
  showR18: boolean;
  /** 漫畫閱讀方向 */
  readingMode: ReadingMode;
  /** 看漫畫時用音量鍵翻頁（作品頁與全螢幕） */
  volumeKeys: boolean;
  /** 動圖循環播放；在播放列切換 */
  loopAnimation: boolean;
}

const storageKey = "nekomaid.app.settings";
const defaults: AppSettings = {
  showR18: false,
  readingMode: "ltr",
  volumeKeys: false,
  loopAnimation: true,
};

function readStored(): AppSettings {
  try {
    const stored: AppSettings = {
      ...defaults,
      ...JSON.parse(localStorage.getItem(storageKey) ?? "{}"),
    };
    // 0.1.1 以前只有「左右翻頁」，存的值已經不用了，改回預設的左開
    const known = readingModeOptions.some(
      ({ value }) => value === stored.readingMode,
    );
    return known ? stored : { ...stored, readingMode: defaults.readingMode };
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
