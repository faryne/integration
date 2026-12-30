import type { NekomaidArtwork, NekomaidPhoto } from "@/types/nekomaid.ts";
import { itemSite } from "@/helpers/nekomaid.ts";
import { formatFileSize } from "@/helpers/nekomaidPhoto.ts";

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
 * 縮圖網址：優先用寬 480 px 的版本，還沒補做的舊作品退回長邊 120 px 的。舊作品存的是 http://，一般瀏覽器會自動換成 https，
 * 但 Android WebView 直接擋掉（混合內容），所以在這裡先換好。
 */
export function artworkThumb(item: NekomaidArtwork) {
  return (item.thumb_480 || item.thumb)?.replace(/^http:/, "https:");
}

const mimeTypes: Record<string, string> = {
  gif: "image/gif",
  jpg: "image/jpeg",
  png: "image/png",
  webm: "video/webm",
  webp: "image/webp",
};

/** 網址的副檔名；API 沒有回傳檔案格式。認不得的格式回傳 undefined */
function photoExt(url: string) {
  const ext = url.match(/\.(\w+)(?:\?|$)/)?.[1].toLowerCase();
  return ext && ext in mimeTypes ? ext : undefined;
}

/** 顯示用的圖片資訊：尺寸、檔案大小、格式；沒有資料的是空字串 */
export function photoInfo(photo: NekomaidPhoto) {
  const { width, height, size, url } = photo;
  const ext = photoExt(url);
  return {
    dimensions:
      width && height ? `${Math.round(width)} × ${Math.round(height)}` : "",
    fileSize: formatFileSize(size),
    format: ext === "webm" ? "WebM" : (ext?.toUpperCase() ?? ""),
  };
}

/** 存到手機用的網址、檔名與格式；格式只能看網址的副檔名，認不得時當成 jpg */
export function photoFile(item: NekomaidArtwork, index: number) {
  const { url } = item.photos[index];
  const ext = photoExt(url) ?? "jpg";
  const page =
    item.photos.length > 1 ? `_p${String(index + 1).padStart(2, "0")}` : "";
  return {
    url,
    fileName: `${itemSite(item)}_${item.artwork_id}${page}.${ext}`,
    mimeType: mimeTypes[ext],
  };
}
