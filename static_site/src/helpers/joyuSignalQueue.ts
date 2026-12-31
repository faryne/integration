import type { JoyuVideoSignal, SignalAction } from "@/apis/av/joyu_signals.ts";

interface SignalApi {
  send: (signals: JoyuVideoSignal[]) => Promise<unknown>;
  removeSkip: (no: string) => Promise<unknown>;
  clear: () => Promise<unknown>;
  /** 再送一次也不會成功的錯誤（內容不對），這批就丟掉 */
  isRejected: (error: unknown) => boolean;
  batchLimit: number;
}

/** 攢到幾筆就送 */
export const FLUSH_SIZE = 10;
/** 一直送不出去時最多留幾筆，舊的先丟 */
const MAX_PENDING = 200;

/**
 * 行為紀錄的暫存：攢一批再送，送失敗的留到下一批。App 與網站共用，換頁、退到背景時由各自呼叫 flush。
 * 送出、復原、清除依序執行，復原才不會比還在路上的那一批先到
 */
export function createSignalQueue(api: SignalApi) {
  let pending: JoyuVideoSignal[] = [];
  let last: Promise<unknown> = Promise.resolve();

  const inOrder = <T>(task: () => Promise<T>) => {
    const run = last.then(task);
    last = run.catch(() => undefined);
    return run;
  };

  const sendPending = async () => {
    while (pending.length > 0) {
      const batch = pending.slice(0, api.batchLimit);
      pending = pending.slice(batch.length);
      try {
        await api.send(batch);
      } catch (error) {
        if (api.isRejected(error)) continue;
        pending = [...batch, ...pending].slice(-MAX_PENDING);
        return;
      }
    }
  };

  /** 把攢著的都送出去；送失敗不會丟錯誤 */
  const flush = () => inOrder(sendPending);

  const dropSkip = (no: string) => {
    const rest = pending.filter(
      (signal) => signal.no !== no || signal.action !== "skip",
    );
    const dropped = rest.length < pending.length;
    pending = rest;
    return dropped;
  };

  return {
    flush,
    record(no: string, action: SignalAction) {
      pending = [...pending, { no, action }].slice(-MAX_PENDING);
      // 送不出去時每滿一批再試一次，不要每滑一張就重送
      if (pending.length % FLUSH_SIZE === 0) void flush();
    },
    /** 復原跳過：還沒送出就直接拿掉，已送出（或正在送）的才請後端刪 */
    async undoSkip(no: string) {
      if (dropSkip(no)) return;
      await inOrder(async () => {
        // 等的時候那一批可能送失敗、又放回來了
        if (!dropSkip(no)) await api.removeSkip(no);
      }).catch(() => undefined);
    },
    /** 清除全部紀錄；失敗會丟錯誤，讓畫面提示 */
    clear: () =>
      inOrder(async () => {
        await api.clear();
        pending = [];
      }),
    /** 換帳號時丟掉還沒送的，免得記到別人身上 */
    reset() {
      pending = [];
    },
  };
}
