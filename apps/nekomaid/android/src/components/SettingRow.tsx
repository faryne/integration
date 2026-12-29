import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Box, ButtonBase, Switch, Typography } from "@mui/material";
import type { ReactNode } from "react";

/** 設定頁的一列：開關，或點了就執行的項目 */
export function SettingRow({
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

export function SettingSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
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
