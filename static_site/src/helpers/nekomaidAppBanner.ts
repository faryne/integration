const storageKey = "nekomaid-app-banner-dismissed";

/** 使用者關過 App 下載橫幅；瀏覽器不給用 localStorage 時當成沒關過 */
export function isAppBannerDismissed() {
  try {
    return window.localStorage.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

export function dismissAppBanner() {
  try {
    window.localStorage.setItem(storageKey, "1");
  } catch {
    // 存不了就只在這次關掉
  }
}
