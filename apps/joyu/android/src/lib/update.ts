import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";

import { fetchJoyuAppReleases } from "@/apis/av/joyu_app.ts";
import { isNewerVersion, releaseNoteItems } from "@/helpers/appRelease.ts";
import type { AppRelease } from "@/types/appRelease.ts";
import { openBrowser } from "@app/lib/browser.ts";
import { showSnack } from "@app/lib/snack.ts";
import { createSavedStore, createStore } from "@app/lib/store.ts";

interface UpdateState {
  /** 上次查到、比當時安裝的版本新的正式版，由新到舊；存下來，沒有網路時設定頁也能顯示 */
  releases: AppRelease[];
  checkedAt: number;
  /** 按過「先不要」的版本，不再主動提示 */
  dismissedVersion: string;
}

const RELEASES_PAGE = "https://joyu.fyi/app";
/** 正式版的 applicationId；測試版多了 .debug（android/app/build.gradle），是另一個 App，裝正式版不會覆蓋它 */
const OFFICIAL_ID = "fyi.joyu.app";
const CHECK_INTERVAL = 24 * 60 * 60 * 1000;

// 使用者沒有主動要求檢查，存不進去就下次再查，不用提示
const store = createSavedStore<UpdateState>(
  "joyu.update",
  { releases: [], checkedAt: 0, dismissedVersion: "" },
  () => undefined,
);

export interface Update {
  version: string;
  downloadUrl: string;
  /** 中間跳過好幾版時，把每一版的更新內容都列出來 */
  notes: string[];
}

/** 從所有版本算出要更新到哪一版；已經是最新時是 undefined */
export function findUpdate(
  releases: AppRelease[],
  current: string,
): Update | undefined {
  const newer = releases.filter((r) => isNewerVersion(r.version, current));
  if (!newer.length) return undefined;
  return {
    version: newer[0].version,
    downloadUrl: newer[0].download_url,
    notes: newer.flatMap((r) => releaseNoteItems(r.notes)),
  };
}

// 裝著的是哪一種；還沒問到手機之前是 undefined，先不提示
const build = createStore<"official" | "test" | undefined>(undefined);

/** prompt 是要不要主動提示；測試版不會有更新 */
export function useUpdate() {
  const { releases, dismissedVersion } = store.use();
  const installed = build.use();
  const update =
    installed === "official"
      ? findUpdate(releases, __APP_VERSION__)
      : undefined;
  return {
    update,
    isTest: installed === "test",
    prompt: Boolean(update) && update?.version !== dismissedVersion,
  };
}

export const dismissUpdate = (version: string) =>
  store.update((state) => ({ ...state, dismissedVersion: version }));

async function open(url: string) {
  try {
    await openBrowser(url, "external");
  } catch {
    showSnack("打不開瀏覽器，請確認手機有安裝瀏覽器");
  }
}

export const downloadUpdate = (update: Update) => open(update.downloadUrl);
export const openReleasesPage = () => open(RELEASES_PAGE);

async function checkUpdate() {
  // 手機時間調回過去時，checkedAt 會在未來，也要重查
  const elapsed = Date.now() - store.get().checkedAt;
  if (elapsed >= 0 && elapsed < CHECK_INTERVAL) return;
  try {
    const releases = (await fetchJoyuAppReleases()).filter((r) =>
      isNewerVersion(r.version, __APP_VERSION__),
    );
    store.update((state) => ({ ...state, releases, checkedAt: Date.now() }));
  } catch {
    // 使用者沒有主動要求檢查，失敗不用提示；下次打開 App 再試
  }
}

/** 打開 App 或從背景切回來時檢查，一天最多一次 */
export async function listenUpdate() {
  // 在瀏覽器開發時不檢查
  if (!Capacitor.isNativePlatform()) return;
  const { id } = await App.getInfo();
  build.set(id === OFFICIAL_ID ? "official" : "test");
  if (id !== OFFICIAL_ID) return;
  void checkUpdate();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void checkUpdate();
  });
}
