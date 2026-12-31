import { joyuApi } from "@/apis/av/joyu_me.ts";

// joyu 行為紀錄（跳過、點開、播放）：給找配菜的口味推薦用。整批送出的時機見 helpers/joyuSignalQueue.ts

export type SignalAction = "skip" | "open" | "play";

export interface JoyuVideoSignal {
  no: string;
  action: SignalAction;
}

/** 後端一次最多收幾筆 */
export const SIGNAL_BATCH_LIMIT = 50;

/** uid 是這些行為的主人；送出時已經換帳號就會失敗 */
export const signalApi = (uid: string) => ({
  send: (signals: JoyuVideoSignal[]) =>
    joyuApi<null>("POST", "/signals", { data: { signals }, uid }),
  /** 復原跳過 */
  removeSkip: (no: string) =>
    joyuApi<null>("DELETE", `/signals/${encodeURIComponent(no)}/skip`, { uid }),
  /** 清除全部行為紀錄；片單與追蹤不動 */
  clear: () => joyuApi<null>("DELETE", "/signals", { uid }),
});
