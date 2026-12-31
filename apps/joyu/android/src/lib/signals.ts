import { App } from "@capacitor/app";
import axios from "axios";

import {
  SIGNAL_BATCH_LIMIT,
  type SignalAction,
  signalApi,
} from "@/apis/av/joyu_signals.ts";
import { createSignalQueue } from "@/helpers/joyuSignalQueue.ts";

import { getAccount } from "@app/lib/account.ts";

const createQueue = (uid: string) =>
  createSignalQueue({
    ...signalApi(uid),
    isRejected: (error) =>
      axios.isAxiosError(error) && error.response?.status === 400,
    batchLimit: SIGNAL_BATCH_LIMIT,
  });

let current: { uid: string; queue: ReturnType<typeof createQueue> } | undefined;

/**
 * 目前帳號的佇列；沒登入是 undefined。換帳號就換一個新的，
 * 舊的連同還沒送完的一起作廢，而且它的請求綁定原本的帳號，不會用新帳號送出
 */
function myQueue() {
  const uid = getAccount()?.uid;
  if (uid !== current?.uid)
    current = uid ? { uid, queue: createQueue(uid) } : undefined;
  return current?.queue;
}

/** 記下跳過、點開、播放，給找配菜推薦用；沒登入不記 */
export const recordSignal = (no: string, action: SignalAction) =>
  // 後端的番號一律小寫
  myQueue()?.record(no.toLowerCase(), action);

export const undoSkip = (no: string) =>
  void myQueue()?.undoSkip(no.toLowerCase());

export const flushSignals = async () => myQueue()?.flush();

/** 失敗會丟錯誤 */
export const clearSignals = async () => myQueue()?.clear();

/** App 退到背景時把攢著的送出去，之後可能就被系統關掉了 */
export const flushOnPause = () =>
  App.addListener("pause", () => void flushSignals());
