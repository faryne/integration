import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Box, Button, Link, Stack, Typography } from "@mui/material";
import { useState } from "react";

import { AgeDialog } from "@app/components/AgeDialog.tsx";
import { DataSection } from "@app/components/DataSection.tsx";
import { ImageCacheSection } from "@app/components/ImageCacheSection.tsx";
import { PillChip } from "@app/components/PillChip.tsx";
import { SettingRow, SettingSection } from "@app/components/SettingRow.tsx";
import { TabBar } from "@app/components/TabBar.tsx";
import icon from "@app/icon.webp";
import {
  readingModeOptions,
  updateSettings,
  useSettings,
} from "@app/lib/settings.ts";
import { useUpdate } from "@app/lib/update.ts";

const websiteUrl = import.meta.env.VITE_NEKOMAID_APP_ORIGIN;

export function SettingsPage() {
  const { showR18, readingMode, volumeKeys } = useSettings();
  const { release } = useUpdate();
  const [confirmingAge, setConfirmingAge] = useState(false);

  return (
    <Stack
      component="main"
      spacing={3}
      sx={{
        pb: "calc(24px + var(--tab-bar-height))",
        pt: "calc(20px + var(--safe-top))",
        px: 2.5,
      }}
    >
      <Typography component="h1" fontWeight={900} variant="h5">
        設定
      </Typography>
      <Box sx={{ bgcolor: "primary.light", borderRadius: 5, p: 2 }}>
        <Stack alignItems="center" direction="row" spacing={1.75}>
          <Box
            alt=""
            component="img"
            src={icon}
            sx={{ borderRadius: 3.5, height: 56, width: 56 }}
          />
          <Box>
            <Typography fontWeight={700}>難以名狀的抓圖器</Typography>
            <Typography color="text.secondary" fontSize={13}>
              版本 {__APP_VERSION__}
            </Typography>
            <Link
              href={websiteUrl}
              rel="noreferrer"
              sx={{
                alignItems: "center",
                display: "inline-flex",
                fontSize: 14,
                fontWeight: 700,
                gap: 0.5,
                minHeight: 32,
              }}
              target="_blank"
            >
              {new URL(websiteUrl).host}
              <OpenInNewIcon sx={{ fontSize: 16 }} />
            </Link>
          </Box>
        </Stack>
        {release && (
          <Stack
            alignItems="center"
            direction="row"
            justifyContent="space-between"
            sx={{
              borderTop: 1,
              borderColor: "secondary.main",
              mt: 1.5,
              pt: 1.5,
            }}
          >
            <Typography fontSize={15} fontWeight={700}>
              有新版本 {release.version}
            </Typography>
            <Button
              href={release.download_url}
              rel="noreferrer"
              target="_blank"
              variant="contained"
            >
              更新
            </Button>
          </Stack>
        )}
      </Box>
      <SettingSection title="瀏覽">
        <SettingRow
          checked={showR18}
          description="關閉時不會出現在探索、搜尋和收藏"
          onClick={() =>
            showR18
              ? updateSettings({ showR18: false })
              : setConfirmingAge(true)
          }
          title="顯示 R18 作品"
        />
        <Box
          aria-label="漫畫閱讀方向"
          role="group"
          sx={{ borderBottom: 1, borderColor: "divider", py: 1.5 }}
        >
          <Typography fontSize={16} fontWeight={500}>
            漫畫閱讀方向
          </Typography>
          <Typography color="text.secondary" fontSize={13}>
            左開的下一頁在右邊，右開的下一頁在左邊
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            {readingModeOptions.map(({ label, value }) => (
              <PillChip
                key={value}
                label={label}
                onClick={() => updateSettings({ readingMode: value })}
                selected={value === readingMode}
              />
            ))}
          </Stack>
        </Box>
        <SettingRow
          checked={volumeKeys}
          description="看漫畫時，音量下是下一頁、音量上是上一頁"
          onClick={() => updateSettings({ volumeKeys: !volumeKeys })}
          title="用音量鍵翻頁"
        />
      </SettingSection>
      <ImageCacheSection />
      <DataSection />
      <AgeDialog onClose={() => setConfirmingAge(false)} open={confirmingAge} />
      <TabBar />
    </Stack>
  );
}
