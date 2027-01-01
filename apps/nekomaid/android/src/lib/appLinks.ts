import { App } from "@capacitor/app";

import { parseNekomaidTargetUrl } from "@/helpers/nekomaidForbidden.ts";
import { setPagePosition } from "@app/lib/pagePosition.ts";

/** 網站的作品頁、畫師頁網址轉成 App 裡的頁面；p 是第幾張（從 1 開始）。其他網址回 null */
export function appLinkTarget(url: string) {
  if (!/^https:\/\/neko\.maid\.tw\//.test(url)) return null;
  const target = parseNekomaidTargetUrl(url);
  if (!target) return null;
  const pageKey = target.filter(Boolean).join("/");
  const page = Number.parseInt(new URL(url).searchParams.get("p") ?? "", 10);
  return { pageKey, index: page > 1 ? page - 1 : 0 };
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
    open(`/${target.pageKey}`);
  });
}
