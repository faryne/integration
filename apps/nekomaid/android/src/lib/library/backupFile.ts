import { registerPlugin } from "@capacitor/core";

import {
  type Backup,
  BackupError,
  exportLibrary,
  importLibrary,
  parseBackup,
} from "@app/lib/library/backup.ts";
import { database } from "@app/lib/library/database.ts";
import { changeLibrary } from "@app/lib/library/useLibrary.ts";
import { reloadRecords } from "@app/lib/retrieveHistory.ts";
import { hideSnack, showSnack } from "@app/lib/snack.ts";

/** 原生外掛，見 android/app/src/main/java/tw/maid/neko/BackupFilePlugin.java */
const BackupFile = registerPlugin<{
  save: (options: {
    fileName: string;
    text: string;
  }) => Promise<{ saved: boolean }>;
  /** 使用者取消時沒有內容 */
  open: () => Promise<{ text?: string; name?: string }>;
}>("BackupFile");

/** 手機當地的日期，例如 nekomaid-20261229.json */
export function backupFileName(date: Date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("");
  return `nekomaid-${day}.json`;
}

export async function exportToFile() {
  try {
    const { saved } = await BackupFile.save({
      fileName: backupFileName(new Date()),
      text: await exportLibrary(database),
    });
    // 檔名可以在系統畫面改，這裡不寫檔名
    if (saved) showSnack("已匯出收藏與抓圖紀錄");
  } catch {
    showSnack("沒有匯出成功，請再試一次");
  }
}

export interface PickedBackup {
  name: string;
  backup: Backup;
}

/** 選檔案並檢查內容；取消或檔案不能用時是 undefined，不能用的原因已經顯示 */
export async function pickBackup(): Promise<PickedBackup | undefined> {
  // 上一次的提示會蓋住接下來的確認畫面
  hideSnack();
  try {
    const { text, name } = await BackupFile.open();
    if (text === undefined) return;
    return { name: name ?? "", backup: parseBackup(text) };
  } catch (error) {
    showSnack(error instanceof BackupError ? error.message : "無法讀取檔案");
  }
}

export async function importBackup(backup: Backup) {
  const work = importLibrary(database, backup);
  if (!(await changeLibrary(work))) return;
  await reloadRecords();
  const { favorites, retrieves } = await work;
  showSnack(`已匯入，新增 ${favorites} 件收藏、${retrieves} 筆抓圖紀錄`);
}
