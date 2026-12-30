import { SystemBars, SystemBarsStyle } from "@capacitor/core";

import { showSaveError } from "@app/lib/snack.ts";
import { createSavedStore } from "@app/lib/store.ts";

export interface AppSettings {
  /** 確認過年滿 18 歲才能進入 */
  ageConfirmed: boolean;
  theme: "light" | "dark";
  /** MissAV 的開啟方式：sheet 從下方滑出、browser 跳到手機的瀏覽器 */
  playerMode: "sheet" | "browser";
}

const store = createSavedStore<AppSettings>(
  "joyu.settings",
  { ageConfirmed: false, theme: "light", playerMode: "sheet" },
  showSaveError,
);

export const useSettings = store.use;
export const getSettings = store.get;

export function updateSettings(patch: Partial<AppSettings>) {
  store.update((current) => ({ ...current, ...patch }));
  applyTheme();
}

/** 把深淺色套到畫面（色票在 theme.css）與系統狀態列 */
export function applyTheme() {
  const { theme } = store.get();
  document.documentElement.dataset.theme = theme;
  // 瀏覽器開發時沒有系統列，忽略錯誤
  void SystemBars.setStyle({
    style: theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
  }).catch(() => undefined);
}
