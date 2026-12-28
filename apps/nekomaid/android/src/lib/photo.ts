import type { NekomaidArtwork, NekomaidPhoto } from "@/types/nekomaid.ts";
import { itemSite } from "@/helpers/nekomaid.ts";

export function artworkKey(item: NekomaidArtwork) {
  return `${itemSite(item)}/${item.author_id}/${item.artwork_id}`;
}

/** 寬高比（寬÷高）；API 沒給尺寸時當成正方形 */
export function photoRatio(photo?: NekomaidPhoto) {
  if (photo?.width && photo.height) return photo.width / photo.height;
  return photo?.ratio || 1;
}

/** 動圖存成 WebM；API 沒有回傳檔案格式，只能看網址的副檔名 */
export function isVideoPhoto(photo?: NekomaidPhoto) {
  return /\.webm(\?|$)/i.test(photo?.url ?? "");
}

/**
 * 縮圖網址。舊作品存的是 http://，一般瀏覽器會自動換成 https，
 * 但 Android WebView 直接擋掉（混合內容），所以在這裡先換好。
 */
export function artworkThumb(item: NekomaidArtwork) {
  return item.thumb?.replace(/^http:/, "https:");
}
