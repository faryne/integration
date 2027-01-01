import { Box, LinearProgress, Stack, Typography } from "@mui/material";
import { useState } from "react";

import { ConfirmDialog } from "@app/components/ConfirmDialog.tsx";
import { PillChip } from "@app/components/PillChip.tsx";
import { SettingRow, SettingSection } from "@app/components/SettingRow.tsx";
import {
  cacheLimits,
  formatCacheSize,
  useImageCache,
} from "@app/lib/imageCache.ts";

const blockSx = { borderBottom: 1, borderColor: "divider", py: 1.75 } as const;

/** 設定頁的「圖片快取」：原圖的用量、容量上限與清除 */
export function ImageCacheSection() {
  const { status, setLimit, clear } = useImageCache();
  /** 等使用者確認的上限；改小到比目前用量還少時才問 */
  const [pending, setPending] = useState<number>();
  if (!status) return null;

  const { bytes, limit } = status;
  const used = formatCacheSize(bytes);
  const percent = Math.min((bytes / limit) * 100, 100);
  const choose = (next: number) => {
    if (next < bytes) setPending(next);
    else if (next !== limit) void setLimit(next);
  };

  return (
    <SettingSection title="圖片快取">
      <Box sx={blockSx}>
        <Stack
          alignItems="baseline"
          direction="row"
          justifyContent="space-between"
        >
          <Typography fontSize={16} fontWeight={500}>
            目前使用
          </Typography>
          <Typography fontSize={15}>
            <b>{used}</b>
            <Box component="span" sx={{ color: "text.secondary" }}>
              {` / ${formatCacheSize(limit)}`}
            </Box>
          </Typography>
        </Stack>
        <LinearProgress
          aria-label="圖片快取用量"
          sx={{
            bgcolor: "divider",
            borderRadius: 5,
            height: 10,
            mb: 1,
            mt: 1.25,
          }}
          value={percent}
          variant="determinate"
        />
        <Typography color="text.secondary" fontSize={13}>
          看過的原圖存在手機裡，再看一次不用重新下載。動圖不會存。
        </Typography>
      </Box>
      <Box aria-label="容量上限" role="group" sx={blockSx}>
        <Typography fontSize={16} fontWeight={500}>
          容量上限
        </Typography>
        <Typography color="text.secondary" fontSize={13}>
          滿了就從最久沒看的圖片開始刪
        </Typography>
        <Stack
          direction="row"
          flexWrap="wrap"
          spacing={1}
          sx={{ mt: 1.25 }}
          useFlexGap
        >
          {cacheLimits.map((value) => (
            <PillChip
              key={value}
              label={formatCacheSize(value)}
              onClick={() => choose(value)}
              selected={value === limit}
            />
          ))}
        </Stack>
      </Box>
      <SettingRow
        description="收藏、抓圖紀錄和存到相簿的圖片都會留著"
        onClick={() => void clear()}
        title="清除圖片快取"
      />
      {pending !== undefined && (
        <ConfirmDialog
          confirmLabel={`改成 ${formatCacheSize(pending)}`}
          description={`目前用了 ${used}，會刪掉大約 ${formatCacheSize(bytes - pending)} 最久沒看的圖片。之後再看時會重新下載。`}
          onClose={() => setPending(undefined)}
          onConfirm={() => void setLimit(pending)}
          open
          title={`改成 ${formatCacheSize(pending)}？`}
        />
      )}
    </SettingSection>
  );
}
