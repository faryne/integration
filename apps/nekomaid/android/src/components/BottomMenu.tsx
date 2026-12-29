import {
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import type { ReactNode } from "react";

import { useBackHandler } from "@app/lib/backButton.ts";

export interface MenuAction {
  label: string;
  description?: string;
  /** 刪除這類動作用紅字 */
  danger?: boolean;
  icon: ReactNode;
  onClick: () => void;
}

/** 從底部拉出的選單；選了就關閉 */
export function BottomMenu({
  open,
  actions,
  onClose,
}: {
  open: boolean;
  actions: MenuAction[];
  onClose: () => void;
}) {
  useBackHandler(open, onClose);
  return (
    <Drawer
      anchor="bottom"
      onClose={onClose}
      open={open}
      slotProps={{
        paper: {
          sx: {
            bgcolor: "background.default",
            borderRadius: "28px 28px 0 0",
            pb: "var(--safe-bottom)",
          },
        },
      }}
    >
      <List sx={{ py: 1.5 }}>
        {actions.map(({ label, description, danger, icon, onClick }) => (
          <ListItemButton
            key={label}
            onClick={() => {
              onClose();
              onClick();
            }}
            sx={{
              color: danger ? "error.main" : undefined,
              minHeight: 56,
              px: 2.5,
            }}
          >
            <ListItemIcon sx={{ color: "inherit", minWidth: 40 }}>
              {icon}
            </ListItemIcon>
            <ListItemText primary={label} secondary={description} />
          </ListItemButton>
        ))}
      </List>
    </Drawer>
  );
}
