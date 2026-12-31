import type { Video } from "@/types/av.ts";

import { openBrowser } from "@app/lib/browser.ts";
import { getSettings } from "@app/lib/settings.ts";
import { recordSignal } from "@app/lib/signals.ts";
import { showSnack } from "@app/lib/snack.ts";
import { makerNo } from "@app/lib/video.ts";

/** 網址規則跟網站的影片頁相同（static_site 的 components/av/video_detail.tsx） */
export const missavUrl = (video: Video) =>
  `https://missav.ws/${makerNo(video)}`;

/** 依設定開啟 MissAV：對方不允許嵌進網頁，所以交給瀏覽器的頁面，從下方滑出或整個跳過去 */
export async function openMissav(video: Video) {
  recordSignal(video.no, "play");
  const { playerMode } = getSettings();
  try {
    await openBrowser(
      missavUrl(video),
      playerMode === "sheet" ? "sheet" : "external",
    );
  } catch {
    showSnack("打不開 MissAV，請確認手機有安裝瀏覽器");
  }
}
