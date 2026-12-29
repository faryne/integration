import { type Database, database } from "@app/lib/library/database.ts";
import {
  clearRetrieves,
  listRetrieves,
  upsertRetrieve,
} from "@app/lib/library/retrieves.ts";
import { showSnack } from "@app/lib/snack.ts";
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

// 0.2 以前存在 localStorage，第一次打開時搬進 SQLite
const legacyStorageKey = "nekomaid.app.retrieves";

/** 上次還在等回應 App 就被關掉的，結果已經收不到，改成可以重抓 */
export function restoreRecords(records: RetrieveRecord[]): RetrieveRecord[] {
  return records.map((record) =>
    record.status === "sending"
      ? { ...record, status: "failed", message: "沒有收到結果" }
      : record,
  );
}

// 畫面讀這份，SQLite 在背景跟著寫；剛打開還沒讀完時分享進來的紀錄也不會漏掉
const store = createStore<RetrieveRecord[]>([]);

export const useRetrieveHistory = store.use;

type RecordKey = Pick<RetrieveRecord, "site" | "artworkId">;

const isSame = (a: RecordKey, b: RecordKey) =>
  a.site === b.site && a.artworkId === b.artworkId;

function parseLegacyRecords(stored: string) {
  try {
    return JSON.parse(stored) as RetrieveRecord[];
  } catch {
    return [];
  }
}

async function moveLegacyRecords(db: Database) {
  const stored = localStorage.getItem(legacyStorageKey);
  if (!stored) return;
  await db.batch(parseLegacyRecords(stored).map(upsertRetrieve));
  localStorage.removeItem(legacyStorageKey);
}

/** 打開 App 時讀進來 */
export async function loadRecords(db = database) {
  try {
    await moveLegacyRecords(db);
    const stored = restoreRecords(await listRetrieves(db));
    const current = store.get();
    store.set([
      ...current,
      ...stored.filter((item) => !current.some((now) => isSame(now, item))),
    ]);
  } catch {
    showSnack("讀不到抓圖紀錄");
  }
}

/** 匯入後整份重讀 */
export async function reloadRecords(db = database) {
  store.set(await listRetrieves(db));
}

function persist(record: RetrieveRecord) {
  database
    .batch([upsertRetrieve(record)])
    .catch(() => showSnack("抓圖紀錄沒有存成功"));
}

/** 新增一筆放最前面；同一件作品的舊紀錄換掉 */
export function addRecord(record: RetrieveRecord) {
  store.set([record, ...store.get().filter((item) => !isSame(item, record))]);
  persist(record);
}

export function patchRecord(key: RecordKey, patch: Partial<RetrieveRecord>) {
  const current = store.get().find((item) => isSame(item, key));
  if (!current) return;
  const next = { ...current, ...patch };
  store.set(store.get().map((item) => (item === current ? next : item)));
  persist(next);
}

export function clearRecords() {
  store.set([]);
  clearRetrieves(database).catch(() => showSnack("抓圖紀錄沒有清除成功"));
}
