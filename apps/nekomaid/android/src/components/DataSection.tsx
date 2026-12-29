import { useState } from "react";

import { ImportSheet } from "@app/components/ImportSheet.tsx";
import { SettingRow, SettingSection } from "@app/components/SettingRow.tsx";
import { useImageCache } from "@app/lib/imageCache.ts";
import {
  exportToFile,
  type PickedBackup,
  pickBackup,
} from "@app/lib/library/backupFile.ts";

/** 設定頁的「資料」：匯出、匯入、清除快取 */
export function DataSection() {
  const imageCache = useImageCache();
  const [picked, setPicked] = useState<PickedBackup>();

  return (
    <SettingSection title="資料">
      <SettingRow
        description="存成一個檔案，換手機時用"
        onClick={() => void exportToFile()}
        title="匯出收藏與抓圖紀錄"
      />
      <SettingRow
        description="選擇先前匯出的檔案"
        onClick={() => void pickBackup().then(setPicked)}
        title="匯入收藏與抓圖紀錄"
      />
      <SettingRow
        description={imageCache.usage}
        onClick={() => void imageCache.clear()}
        title="清除圖片快取"
      />
      {picked && (
        <ImportSheet {...picked} onClose={() => setPicked(undefined)} />
      )}
    </SettingSection>
  );
}
