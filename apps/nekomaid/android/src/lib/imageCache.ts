import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";

import { showSnack } from "@app/lib/snack.ts";

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/ImageCachePlugin.java */
const ImageCache = registerPlugin<{
  size: () => Promise<{ bytes: number }>;
  clear: () => Promise<void>;
}>("ImageCache");

const megabyte = 1024 * 1024;

/** 清空後仍有索引檔，不到 0.1 MB 都算沒有 */
export function formatCacheSize(bytes: number) {
  const size = bytes / megabyte;
  if (size < 0.1) return "目前沒有快取";
  return `目前使用 ${size < 10 ? size.toFixed(1) : Math.round(size)} MB`;
}

/** 圖片快取的用量與清除；還沒讀到用量時 usage 是 undefined */
export function useImageCache() {
  const [bytes, setBytes] = useState<number>();
  useEffect(() => {
    // 在瀏覽器開發時沒有這個外掛
    if (!Capacitor.isNativePlatform()) return;
    ImageCache.size().then(
      (result) => setBytes(result.bytes),
      () => undefined,
    );
  }, []);

  const clear = async () => {
    try {
      await ImageCache.clear();
      // WebView 在背景刪檔，馬上重算還會是舊的用量
      setBytes(0);
      showSnack("已清除圖片快取");
    } catch {
      showSnack("無法清除圖片快取");
    }
  };

  return {
    usage: bytes === undefined ? undefined : formatCacheSize(bytes),
    clear,
  };
}
