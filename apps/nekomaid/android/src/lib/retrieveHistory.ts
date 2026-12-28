import { createStore } from "@app/lib/store.ts";

export type RetrieveStatus =
  /** 等伺服器回應 */
  | "sending"
  /** 動圖與張數多的作品由伺服器在背景抓 */
  | "queued"
  | "done"
  /** 站上本來就有 */
  | "exists"
  /** 畫師或作品不開放收錄 */
  | "forbidden"
  | "failed";

/** 一筆抓圖紀錄；同一件作品只留最新一筆 */
export interface RetrieveRecord {
  site: string;
  /** 來源站的作品 ID */
  artworkId: string;
  status: RetrieveStatus;
  createdAt: number;
  /** 本站作品頁的路徑 */
  path?: string;
  /** 沒抓到的原因 */
  message?: string;
  // 以下等作品抓好後才有
  title?: string;
  authorName?: string;
  thumb?: string;
  isR18?: boolean;
}

const storageKey = "nekomaid.app.retrieves";
const maxRecords = 50;

/** 上次還在等回應 App 就被關掉的，結果已經收不到，改成可以重抓 */
export function restoreRecords(records: RetrieveRecord[]): RetrieveRecord[] {
  return records.map((record) =>
    record.status === "sending"
      ? { ...record, status: "failed", message: "沒有收到結果" }
      : record,
  );
}

function readStored() {
  try {
    return restoreRecords(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
  } catch {
    return [];
  }
}

const store = createStore(readStored());

// 紀錄只存在手機，不會上傳
export const useRetrieveHistory = store.use;

function save(records: RetrieveRecord[]) {
  localStorage.setItem(storageKey, JSON.stringify(records));
  store.set(records);
}

type RecordKey = Pick<RetrieveRecord, "site" | "artworkId">;

const isSame = (a: RecordKey, b: RecordKey) =>
  a.site === b.site && a.artworkId === b.artworkId;

/** 新增一筆放最前面；同一件作品的舊紀錄換掉 */
export function addRecord(record: RetrieveRecord) {
  const others = store.get().filter((item) => !isSame(item, record));
  save([record, ...others].slice(0, maxRecords));
}

export function patchRecord(key: RecordKey, patch: Partial<RetrieveRecord>) {
  save(
    store
      .get()
      .map((item) => (isSame(item, key) ? { ...item, ...patch } : item)),
  );
}

export function clearRecords() {
  save([]);
}
