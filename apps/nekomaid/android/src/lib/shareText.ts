import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from "@capacitor/core";

import { showSnack } from "@app/lib/snack.ts";

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/ShareTextPlugin.java */
const ShareText = registerPlugin<{
  send: (options: { title: string; text: string }) => Promise<void>;
  addListener: (
    event: "received",
    listener: (data: { text: string }) => void,
  ) => Promise<PluginListenerHandle>;
}>("ShareText");

/** 其他 App 分享文字過來時呼叫；App 是因為分享才被打開的也收得到 */
export function listenSharedText(listener: (text: string) => void) {
  // 在瀏覽器開發時沒有這個外掛
  if (!Capacitor.isNativePlatform()) return;
  void ShareText.addListener("received", ({ text }) => listener(text));
}

export function shareLink(title: string, url: string) {
  ShareText.send({ title, text: `${title}\n${url}` }).catch(() =>
    showSnack("無法開啟分享選單"),
  );
}
