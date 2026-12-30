import type { NekomaidPhoto } from "@/types/nekomaid.ts";

/** 檔案大小；沒有資料時回傳空字串 */
export function formatFileSize(size?: number) {
  if (!size || size <= 0) {
    return "";
  }
  if (size >= 1024 * 1024) {
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
  }
  if (size >= 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${size} B`;
}

/** 圖片的尺寸與檔案大小，沒有資料的不列 */
export function imageMetadataLines(photo: NekomaidPhoto) {
  const dimensions =
    photo.width && photo.height
      ? `${Math.round(photo.width)} x ${Math.round(photo.height)} px`
      : "";
  const fileSize = formatFileSize(photo.size);
  return [dimensions, fileSize].filter(Boolean);
}
