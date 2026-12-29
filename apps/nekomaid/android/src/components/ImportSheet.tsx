import { Button, Paper, Stack, Typography } from "@mui/material";

import { BottomSheet } from "@app/components/BottomSheet.tsx";
import {
  importBackup,
  type PickedBackup,
} from "@app/lib/library/backupFile.ts";

/** 匯入前先列出檔案裡有什麼 */
export function ImportSheet({
  name,
  backup,
  onClose,
}: PickedBackup & { onClose: () => void }) {
  const counts = [
    { label: "收藏", count: backup.favorites.length },
    { label: "收藏集", count: backup.collections.length },
    { label: "抓圖紀錄", count: backup.retrieves.length },
  ];
  const exportedOn = new Date(backup.exportedAt).toLocaleDateString("zh-TW");

  return (
    <BottomSheet
      description={[name, `${exportedOn} 匯出`].filter(Boolean).join(" · ")}
      onClose={onClose}
      open
      title="匯入這份資料？"
    >
      <Stack direction="row" spacing={1}>
        {counts.map(({ label, count }) => (
          <Paper
            key={label}
            sx={{ borderRadius: 4, flex: 1, py: 1.5, textAlign: "center" }}
            variant="outlined"
          >
            <Typography fontSize={22} fontWeight={900}>
              {count.toLocaleString()}
            </Typography>
            <Typography color="text.secondary" fontSize={13}>
              {label}
            </Typography>
          </Paper>
        ))}
      </Stack>
      <Typography fontSize={14} lineHeight={1.6} sx={{ py: 1.75 }}>
        會加進這支手機現有的資料，不會刪掉原本的收藏。重複的只留一份。
      </Typography>
      <Stack direction="row" spacing={1.25}>
        <Button onClick={onClose} variant="outlined">
          取消
        </Button>
        <Button
          onClick={() => {
            onClose();
            void importBackup(backup);
          }}
          sx={{ flex: 1 }}
          variant="contained"
        >
          匯入
        </Button>
      </Stack>
    </BottomSheet>
  );
}
