import type { NekomaidArtwork } from "@/types/nekomaid.ts";
import { artworkKey, photoRatio } from "@app/lib/photo.ts";

// 極端長圖、寬圖在列表裁切，避免一張佔滿整個畫面或縮成一條
const minRatio = 0.5;
const maxRatio = 1.8;
// 標題與來源站的高度，換算成欄寬的倍數
const captionHeight = 0.26;

export function tileRatio(item: NekomaidArtwork) {
  return Math.min(maxRatio, Math.max(minRatio, photoRatio(item.photos?.[0])));
}

/**
 * 依序放進目前最矮的一欄。只看已知的寬高比、不量 DOM，
 * 所以載入下一頁時前面的作品不會換位置，返回時捲動位置也對得上。
 */
export function splitColumns(items: NekomaidArtwork[], columnCount = 2) {
  const columns = Array.from({ length: columnCount }, () => ({
    height: 0,
    items: [] as NekomaidArtwork[],
  }));
  const seen = new Set<string>();
  for (const item of items) {
    // 換頁期間有新作品時，同一件可能在兩頁都出現
    const key = artworkKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    const target = columns.reduce((a, b) => (b.height < a.height ? b : a));
    target.items.push(item);
    target.height += 1 / tileRatio(item) + captionHeight;
  }
  return columns.map((column) => column.items);
}
