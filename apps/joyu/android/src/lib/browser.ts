import { Capacitor, registerPlugin } from "@capacitor/core";

import { getSettings } from "@app/lib/settings.ts";

/** sheet 從下方滑出、tab 蓋滿 App、external 跳到手機的瀏覽器 */
type BrowserMode = "sheet" | "tab" | "external";

/** 原生外掛，見 android/app/src/main/java/fyi/joyu/app/BrowserPlugin.java */
const Browser = registerPlugin<{
  open: (options: {
    url: string;
    mode: BrowserMode;
    dark: boolean;
  }) => Promise<void>;
}>("Browser");

/** 手機沒有瀏覽器時會丟錯誤 */
export async function openBrowser(url: string, mode: BrowserMode) {
  if (!Capacitor.isNativePlatform()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await Browser.open({ url, mode, dark: getSettings().theme === "dark" });
}
