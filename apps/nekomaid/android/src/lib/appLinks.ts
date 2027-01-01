import { App } from "@capacitor/app";

import { parseNekomaidTargetUrl } from "@/helpers/nekomaidForbidden.ts";
import { setPagePosition } from "@app/lib/pagePosition.ts";
import { filtersFromParams, filtersToSearch } from "@app/lib/searchFilters.ts";

/** 網站的作品頁、畫師頁網址轉成 App 裡的頁面：作品頁看 p（第幾張，從 1 開始），畫師頁保留搜尋條件。其他網址回 null */
export function appLinkTarget(url: string) {
  if (!/^https:\/\/neko\.maid\.tw\//.test(url)) return null;
  const target = parseNekomaidTargetUrl(url);
  if (!target) return null;
  const pageKey = target.filter(Boolean).join("/");
  const params = new URL(url).searchParams;
  const isArtwork = Boolean(target[2]);
  const page = Number.parseInt(params.get("p") ?? "", 10);
  return {
    pageKey,
    // 來源站已經在路徑上，網站也不看 site 參數
    path: `/${pageKey}${isArtwork ? "" : filtersToSearch({ ...filtersFromParams(params), site: "" })}`,
    index: isArtwork && page > 1 ? page - 1 : 0,
  };
}

/**
 * 在別的 App 點了 neko.maid.tw 的作品或畫師連結；App 是因為連結才被打開的也收得到。
 * 哪些網址會交給 App 見 AndroidManifest.xml
 */
export function listenAppLinks(open: (path: string) => void) {
  return App.addListener("appUrlOpen", ({ url }) => {
    const target = appLinkTarget(url);
    if (!target) return;
    setPagePosition(target.pageKey, target.index);
    open(target.path);
  });
}
