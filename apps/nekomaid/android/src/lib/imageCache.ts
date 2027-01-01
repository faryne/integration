import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";

import { showSnack } from "@app/lib/snack.ts";

interface CacheStatus {
  /** 原圖用掉的空間 */
  bytes: number;
  /** 容量上限 */
  limit: number;
}

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/ImageCachePlugin.java */
const ImageCache = registerPlugin<{
  status: () => Promise<CacheStatus>;
  setLimit: (options: { limit: number }) => Promise<CacheStatus>;
  clear: () => Promise<void>;
}>("ImageCache");

const megabyte = 1024 ** 2;
const gigabyte = 1024 ** 3;

export const cacheLimits = [
  500 * megabyte,
  gigabyte,
  2 * gigabyte,
  5 * gigabyte,
];

/** 不到 1 GB 用 MB；小數最多一位，整數不帶小數 */
export function formatCacheSize(bytes: number) {
  const [size, unit] =
    bytes >= gigabyte ? [bytes / gigabyte, "GB"] : [bytes / megabyte, "MB"];
  return `${Number(size.toFixed(size < 10 ? 1 : 0))} ${unit}`;
}

/** 圖片快取的用量、上限與清除；還沒讀到時 status 是 undefined */
export function useImageCache() {
  const [status, setStatus] = useState<CacheStatus>();
  useEffect(() => {
    // 在瀏覽器開發時沒有這個外掛
    if (!Capacitor.isNativePlatform()) return;
    ImageCache.status().then(setStatus, () => undefined);
  }, []);

  const setLimit = async (limit: number) => {
    try {
      setStatus(await ImageCache.setLimit({ limit }));
    } catch {
      showSnack("無法更改容量上限");
    }
  };

  const clear = async () => {
    try {
      await ImageCache.clear();
      setStatus(await ImageCache.status());
      showSnack("已清除圖片快取");
    } catch {
      showSnack("無法清除圖片快取");
    }
  };

  return { status, setLimit, clear };
}
