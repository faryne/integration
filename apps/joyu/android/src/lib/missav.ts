import { Capacitor, registerPlugin } from "@capacitor/core";

import { getSettings } from "@app/lib/settings.ts";
import { showSnack } from "@app/lib/snack.ts";
import { type AppVideo, makerNo } from "@app/lib/video.ts";

/** 原生外掛，見 android/app/src/main/java/fyi/joyu/app/MissavPlugin.java */
const Missav = registerPlugin<{
  open: (options: {
    url: string;
    sheet: boolean;
    dark: boolean;
  }) => Promise<void>;
}>("Missav");

/** 網址規則跟網站的影片頁相同（static_site 的 components/av/video_detail.tsx） */
export const missavUrl = (video: AppVideo) =>
  `https://missav.ws/${makerNo(video)}`;

/** 依設定開啟 MissAV：對方不允許嵌進網頁，所以交給瀏覽器的頁面，從下方滑出或整個跳過去 */
export async function openMissav(video: AppVideo) {
  const url = missavUrl(video);
  if (!Capacitor.isNativePlatform()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  const { playerMode, theme } = getSettings();
  try {
    await Missav.open({
      url,
      sheet: playerMode === "sheet",
      dark: theme === "dark",
    });
  } catch {
    showSnack("打不開 MissAV，請確認手機有安裝瀏覽器");
  }
}
