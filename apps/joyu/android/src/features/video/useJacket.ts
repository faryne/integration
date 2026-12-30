import { useEffect, useState } from "react";

import { avPackageLargeUrl } from "@/helpers/avCover.ts";

/**
 * 整片外盒圖（pl.jpg：封底＋書背＋封面）的網址；載入並確認是橫的才回傳，
 * NOW PRINTING 佔位圖和只有封面的直圖都不算
 */
export function useJacket(thumb: string) {
  const [loaded, setLoaded] = useState<string>();
  const url = avPackageLargeUrl(thumb);
  useEffect(() => {
    if (!url) return;
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth > image.naturalHeight * 1.3) setLoaded(url);
    };
    image.src = url;
    return () => {
      image.onload = null;
    };
  }, [url]);
  return loaded === url ? loaded : undefined;
}
