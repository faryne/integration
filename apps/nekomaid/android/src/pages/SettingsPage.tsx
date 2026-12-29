import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import {
  Box,
  ButtonBase,
  Link,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { type ReactNode, useState } from "react";

import { AgeDialog } from "@app/components/AgeDialog.tsx";
import { PillChip } from "@app/components/PillChip.tsx";
import { TabBar } from "@app/components/TabBar.tsx";
import icon from "@app/icon.webp";
import { ImageCache } from "@app/lib/imageCache.ts";
import {
  readingModeOptions,
  updateSettings,
  useSettings,
} from "@app/lib/settings.ts";
import { showSnack } from "@app/lib/snack.ts";

const websiteUrl = import.meta.env.VITE_NEKOMAID_APP_ORIGIN;

function SettingRow({
  title,
  description,
  onClick,
  checked,
}: {
  title: string;
  description?: string;
  onClick: () => void;
  /** 有值時是開關，沒有時是可以點的項目 */
  checked?: boolean;
}) {
  const isSwitch = checked !== undefined;
  return (
    <ButtonBase
      aria-checked={checked}
      onClick={onClick}
      role={isSwitch ? "switch" : undefined}
      sx={{
        borderBottom: 1,
        borderColor: "divider",
        justifyContent: "space-between",
        minHeight: 60,
        py: 1,
        textAlign: "left",
        width: "100%",
      }}
    >
      <Box>
        <Typography fontSize={16} fontWeight={500}>
          {title}
        </Typography>
        {description && (
          <Typography color="text.secondary" fontSize={13}>
            {description}
          </Typography>
        )}
      </Box>
      {isSwitch ? (
        <Switch
          checked={checked}
          // 整列就是開關，裡面這個只負責顯示狀態
          inert
        />
      ) : (
        <ChevronRightIcon color="action" />
      )}
    </ButtonBase>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section">
      <Typography
        color="text.secondary"
        component="h2"
        fontSize={14}
        fontWeight={700}
      >
        {title}
      </Typography>
      {children}
    </Box>
  );
}

export function SettingsPage() {
  const { showR18, readingMode, volumeKeys } = useSettings();
  const [confirmingAge, setConfirmingAge] = useState(false);

  const clearCache = async () => {
    try {
      await ImageCache.clear();
      showSnack("已清除圖片快取");
    } catch {
      showSnack("無法清除圖片快取");
    }
  };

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
      <Stack
        alignItems="center"
        direction="row"
        spacing={1.75}
        sx={{ bgcolor: "primary.light", borderRadius: 5, p: 2 }}
      >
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
      <Section title="瀏覽">
        <SettingRow
          checked={showR18}
          description="關閉時不會出現在探索和搜尋"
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
      </Section>
      <Section title="儲存">
        <SettingRow onClick={() => void clearCache()} title="清除圖片快取" />
      </Section>
      <AgeDialog onClose={() => setConfirmingAge(false)} open={confirmingAge} />
      <TabBar />
    </Stack>
  );
}
