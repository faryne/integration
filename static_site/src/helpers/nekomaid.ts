import type {
  NekomaidArtwork,
  NekomaidSearchPayload,
} from "@/types/nekomaid.ts";
import { localNekomaidHosts } from "@/data/nekomaidHosts.ts";
import { userscripts } from "@/data/userscript.ts";
import { setAgeConfirmed, useAgeConfirmed } from "@/helpers/ageConfirmation.ts";
import { isLocalHost } from "@/helpers/localSiteHost.ts";

export const siteLabels: Record<string, string> = {
  pixiv: "Pixiv",
  nico: "Niconico 靜畫",
  tinami: "TINAMI",
};

export const nekomaidUserscriptUrl = userscripts["nekomaid"].url;

/**
 * Android 版（apps/nekomaid/android）建置時指定的正式站網址。
 * App 裡的網域是 localhost，不能靠 hostname 判斷是不是 neko 站，分享連結也要換成正式站；網站本身不設定。
 */
const appSiteOrigin: string = import.meta.env.VITE_NEKOMAID_APP_ORIGIN ?? "";

export function isNekomaidSite() {
  if (appSiteOrigin) {
    return true;
  }
  if (typeof window === "undefined") {
    return false;
  }

  return [
    "nekomaid.web.app",
    "nekomaid.firebaseapp.com",
    "neko.maid.tw",
    ...localNekomaidHosts,
  ].includes(window.location.hostname);
}

/** neko.maid.tw 站內路徑；從 faryne.dev（後台）連過去要用 nekomaidSiteUrl */
export const nekomaidPath = (path = "") => `/${path.replace(/^\/+/, "")}`;

/** 從 faryne.dev 連到 neko.maid.tw 的完整網址；本機連到本機的 neko 站 */
export const nekomaidSiteUrl = (path: string) =>
  `${
    isLocalHost()
      ? `http://${localNekomaidHosts[0]}:${window.location.port}`
      : "https://neko.maid.tw"
  }${path}`;

export type NekomaidTool = "app" | "userscript";

/** 抓圖工具頁；不指定 tab 時由頁面依裝置決定 */
export const nekomaidToolsPath = (tool?: NekomaidTool) =>
  nekomaidPath(tool ? `tools/${tool}` : "tools");

export function itemSite(item: NekomaidArtwork) {
  return String(item.site ?? item.from ?? "");
}

/** 網址用的作品 ID：TINAMI 在站內存成 ti123，但來源站與本站網址都只用數字；收藏、API 仍用原本的 ID */
export function urlArtworkId(site: string, artworkId: string | number) {
  const id = String(artworkId);
  return site === "tinami" ? id.replace(/^ti/, "") : id;
}

/** 本站作品／畫師頁的路徑；作品 ID 空字串時是畫師頁 */
export const nekomaidTargetPath = (
  site: string,
  authorId: string | number,
  artworkId: string | number = "",
) =>
  nekomaidPath(
    [site, authorId, urlArtworkId(site, artworkId)].filter(Boolean).join("/"),
  );

export function artworkPath(item: NekomaidArtwork) {
  return nekomaidTargetPath(itemSite(item), item.author_id, item.artwork_id);
}

/** 站內路徑的完整網址（分享、複製用）；App 裡換成正式站 */
export function nekomaidAbsoluteUrl(path: string) {
  if (appSiteOrigin) {
    return `${appSiteOrigin}${path}`;
  }
  if (typeof window === "undefined") {
    return path;
  }
  return `${window.location.origin}${path}`;
}

export function artworkShareUrl(item: NekomaidArtwork) {
  return nekomaidAbsoluteUrl(artworkPath(item));
}

function isTruthyFlag(value: boolean | number | undefined) {
  return value === true || value === 1;
}

export function isR18Artwork(item: NekomaidArtwork) {
  return isTruthyFlag(item.is_r18) || item.r18 === true;
}

export function isAnimatedArtwork(item: NekomaidArtwork) {
  return isTruthyFlag(item.is_animated) || isTruthyFlag(item.gif);
}

export function artworkPhotoCount(item: NekomaidArtwork) {
  return Number(item.photos_cnt ?? item.photos?.length ?? 0);
}

/** 列表的相關 tag：後端統計的排前面，再補上這一頁作品的 tag，最多 40 個；exclude 是正在搜尋的 tag（不分大小寫） */
export function relatedTags(
  payload?: NekomaidSearchPayload,
  exclude: string[] = [],
) {
  const artworks = payload?.artworks ?? payload?.items ?? [];
  const tags = new Set([
    ...(payload?.relative_tags ?? []),
    ...artworks.flatMap((item) => item.tags ?? []),
  ]);
  const excluded = new Set(exclude.map((tag) => tag.toLowerCase()));
  return [...tags]
    .filter((tag) => !excluded.has(tag.toLowerCase()))
    .slice(0, 40);
}

export function setR18ConfirmedCookie() {
  setAgeConfirmed();
}

export function useR18Confirmed() {
  return useAgeConfirmed();
}

/** 來源站的作品原始頁網址；不支援的站回空字串（禁抓後台、版權申告也用） */
export function siteArtworkUrl(site: string, artworkId: string | number) {
  if (site === "pixiv") return `https://www.pixiv.net/artworks/${artworkId}`;
  if (site === "nico") return `https://seiga.nicovideo.jp/seiga/${artworkId}`;
  if (site === "tinami") {
    return `https://www.tinami.com/view/${urlArtworkId(site, artworkId)}`;
  }
  return "";
}

/** 來源站的畫師頁網址；不支援的站回空字串 */
export function siteAuthorUrl(site: string, authorId: string | number) {
  if (site === "pixiv") return `https://www.pixiv.net/users/${authorId}`;
  if (site === "nico")
    return `https://seiga.nicovideo.jp/user/illust/${authorId}`;
  if (site === "tinami")
    return `https://www.tinami.com/creator/profile/${authorId}`;
  return "";
}

export function externalArtworkUrl(item: NekomaidArtwork) {
  if (item.artwork_page) return item.artwork_page;
  return (
    siteArtworkUrl(itemSite(item), item.artwork_id) ||
    (item.nekomaid_link ?? "")
  );
}

export function externalAuthorUrl(item: NekomaidArtwork) {
  if (item.author_page) return item.author_page;
  return (
    siteAuthorUrl(itemSite(item), item.author_id) || (item.nekomaid_link ?? "")
  );
}
