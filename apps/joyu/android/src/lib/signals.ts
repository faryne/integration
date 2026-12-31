import { App } from "@capacitor/app";
import axios from "axios";

import {
  clearSignals as clearRemote,
  removeSkip,
  sendSignals,
  SIGNAL_BATCH_LIMIT,
  type SignalAction,
} from "@/apis/av/joyu_signals.ts";
import { createSignalQueue } from "@/helpers/joyuSignalQueue.ts";

import { getAccount } from "@app/lib/account.ts";

const queue = createSignalQueue({
  send: sendSignals,
  removeSkip,
  clear: clearRemote,
  isRejected: (error) =>
    axios.isAxiosError(error) && error.response?.status === 400,
  batchLimit: SIGNAL_BATCH_LIMIT,
});

let owner: string | undefined;

/** 有沒有登入；換了帳號就丟掉前一個人還沒送的 */
function signedIn() {
  const uid = getAccount()?.uid;
  if (uid !== owner) queue.reset();
  owner = uid;
  return uid !== undefined;
}

/** 記下跳過、點開、播放，給找配菜推薦用；沒登入不記 */
export function recordSignal(no: string, action: SignalAction) {
  // 後端的番號一律小寫
  if (signedIn()) queue.record(no.toLowerCase(), action);
}

export function undoSkip(no: string) {
  if (signedIn()) void queue.undoSkip(no.toLowerCase());
}

export async function flushSignals() {
  if (signedIn()) await queue.flush();
}

/** 失敗會丟錯誤 */
export const clearSignals = () => queue.clear();

/** App 退到背景時把攢著的送出去，之後可能就被系統關掉了 */
export const flushOnPause = () =>
  App.addListener("pause", () => void flushSignals());
