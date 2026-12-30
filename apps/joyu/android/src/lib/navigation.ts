import type { ActressSummary } from "@app/lib/follows.ts";
import { createStore } from "@app/lib/store.ts";
import type { AppVideo } from "@app/lib/video.ts";

export type Tab = "home" | "swipe" | "soon" | "search" | "me";

export type SheetEntry = { id: number } & (
  | { kind: "video"; video: AppVideo }
  // 出演名字對不到女優資料時只有名字
  | { kind: "actress"; name: string; actress?: ActressSummary }
);

const tab = createStore<Tab>("home");
// 抽屜裡一層一層打開的內容，最後一個是正在看的；空的就是抽屜關著
const sheet = createStore<SheetEntry[]>([]);
let nextId = 0;

export const useTab = tab.use;
export const useSheetStack = sheet.use;

/** 切換主分頁，抽屜一併收起來 */
export function goTab(next: Tab) {
  sheet.set([]);
  tab.set(next);
}

const push = (entry: SheetEntry) => sheet.update((stack) => [...stack, entry]);

export const openVideo = (video: AppVideo) =>
  push({ id: ++nextId, kind: "video", video });

export const openActress = (actress: ActressSummary) =>
  push({ id: ++nextId, kind: "actress", name: actress.name, actress });

/** 只知道名字（作品的出演名單）時用 */
export const openActressByName = (name: string) =>
  push({ id: ++nextId, kind: "actress", name });

export const popSheet = () => sheet.update((stack) => stack.slice(0, -1));
export const closeSheet = () => sheet.set([]);
