import { Capacitor } from "@capacitor/core";

import { fetchNekomaidAppRelease } from "@/apis/nekomaid/appRelease.ts";
import type { NekomaidAppRelease } from "@/types/nekomaidAppRelease.ts";
import { createStore } from "@app/lib/store.ts";

interface UpdateState {
  /** 上次查到的正式版；存下來，沒有網路時設定頁也能顯示 */
  release: NekomaidAppRelease | null;
  checkedAt: number;
  /** 按過「之後再說」的版本，不再主動提示 */
  dismissedVersion?: string;
}

const storageKey = "nekomaid.app.update";
const checkInterval = 24 * 60 * 60 * 1000;

function readStored(): UpdateState {
  const empty = { release: null, checkedAt: 0 };
  try {
    return {
      ...empty,
      ...JSON.parse(localStorage.getItem(storageKey) ?? "{}"),
    };
  } catch {
    return empty;
  }
}

const store = createStore(readStored());

function update(patch: Partial<UpdateState>) {
  const next = { ...store.get(), ...patch };
  localStorage.setItem(storageKey, JSON.stringify(next));
  store.set(next);
}

/** 版本都是 major.minor.patch（後端只回傳這種格式） */
export function isNewerVersion(version: string, current: string) {
  const [a, b] = [version, current].map((v) => v.split(".").map(Number));
  const index = a.findIndex((part, i) => part !== b[i]);
  return index >= 0 && a[index] > b[index];
}

/** 比目前新的版本；prompt 是要不要主動提示 */
export function useUpdate() {
  const { release, dismissedVersion } = store.use();
  const newer =
    release && isNewerVersion(release.version, __APP_VERSION__)
      ? release
      : undefined;
  return {
    release: newer,
    prompt: Boolean(newer) && newer?.version !== dismissedVersion,
  };
}

export function dismissUpdate() {
  update({ dismissedVersion: store.get().release?.version });
}

async function checkUpdate() {
  // 手機時間調回過去時，checkedAt 會在未來，也要重查
  const elapsed = Date.now() - store.get().checkedAt;
  if (elapsed >= 0 && elapsed < checkInterval) return;
  try {
    const release = await fetchNekomaidAppRelease();
    update({ release, checkedAt: Date.now() });
  } catch {
    // 使用者沒有主動要求檢查，失敗不用提示；下次打開 App 再試
  }
}

/** 打開 App 或從背景切回來時檢查，一天最多一次 */
export function listenUpdate() {
  // 在瀏覽器開發時不檢查
  if (!Capacitor.isNativePlatform()) return;
  void checkUpdate();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void checkUpdate();
  });
}
