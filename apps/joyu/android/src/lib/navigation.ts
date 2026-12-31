import type { Video } from "@/types/av.ts";

import type { ActressSummary } from "@app/lib/follows.ts";
import { flushSignals, recordSignal } from "@app/lib/signals.ts";
import { createStore } from "@app/lib/store.ts";

export type Tab = "home" | "swipe" | "soon" | "search" | "me";

export type MeTab = "marks" | "follows" | "settings";

export type SheetEntry = { id: number } & (
  | { kind: "video"; video: Video }
  // 出演名字對不到女優資料時只有名字
  | { kind: "actress"; name: string; actress?: ActressSummary }
);

const tab = createStore<Tab>("home");
// 抽屜裡一層一層打開的內容，最後一個是正在看的；空的就是抽屜關著
const sheet = createStore<SheetEntry[]>([]);
const meTab = createStore<MeTab>("marks");
// 從登入提示過來時，要登入才能做的那件事；離開設定就清掉
const loginHint = createStore("");
let nextId = 0;

export const useTab = tab.use;
export const useMeTab = meTab.use;
export const useLoginHint = loginHint.use;
export const useSheetStack = sheet.use;

/** 切換主分頁，抽屜一併收起來 */
export function goTab(next: Tab) {
  if (tab.get() === "swipe") void flushSignals();
  sheet.set([]);
  loginHint.set("");
  tab.set(next);
}

export function setMeTab(next: MeTab) {
  loginHint.set("");
  meTab.set(next);
}

/** 到設定的登入按鈕，並提示登入後就能做什麼 */
export function goLogin(action: string) {
  goTab("me");
  setMeTab("settings");
  loginHint.set(action);
}

const push = (entry: SheetEntry) => sheet.update((stack) => [...stack, entry]);

export function openVideo(video: Video) {
  recordSignal(video.no, "open");
  push({ id: ++nextId, kind: "video", video });
}

export const openActress = (actress: ActressSummary) =>
  push({ id: ++nextId, kind: "actress", name: actress.name, actress });

/** 只知道名字（作品的出演名單）時用 */
export const openActressByName = (name: string) =>
  push({ id: ++nextId, kind: "actress", name });

export const popSheet = () => sheet.update((stack) => stack.slice(0, -1));
export const closeSheet = () => sheet.set([]);
