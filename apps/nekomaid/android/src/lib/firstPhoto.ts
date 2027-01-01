import { useCallback, useState } from "react";

import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { getPagePosition } from "@app/lib/pagePosition.ts";
import { isVideoPhoto } from "@app/lib/photo.ts";

// 已經顯示過第一張圖的作品；從全螢幕或相關作品返回時圖片有快取，不用再等。關掉 App 就重算
const shown = new Set<string>();

/** 打開作品時要先顯示的那張：動圖是影片，其他是上次看到的那張 */
const firstPhoto = (artwork: NekomaidArtwork, pageKey: string) =>
  artwork.photos?.find(isVideoPhoto) ??
  artwork.photos?.[getPagePosition(pageKey, artwork.photos.length)];

/** 第一張圖是不是還在載入；載入完成或失敗時呼叫 markReady，失敗就交給頁面原本的重試處理 */
export function useFirstPhoto(
  pageKey: string,
  artwork: NekomaidArtwork | undefined,
) {
  const [, setReadyKey] = useState("");
  const markReady = useCallback(() => {
    if (shown.has(pageKey)) return;
    shown.add(pageKey);
    setReadyKey(pageKey);
  }, [pageKey]);
  const waiting = Boolean(
    artwork && firstPhoto(artwork, pageKey) && !shown.has(pageKey),
  );
  return { waiting, markReady };
}
