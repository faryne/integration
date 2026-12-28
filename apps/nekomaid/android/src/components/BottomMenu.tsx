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
        {actions.map(({ label, icon, onClick }) => (
          <ListItemButton
            key={label}
            onClick={() => {
              onClose();
              onClick();
            }}
            sx={{ minHeight: 56, px: 2.5 }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>{icon}</ListItemIcon>
            <ListItemText primary={label} />
          </ListItemButton>
        ))}
      </List>
    </Drawer>
  );
}
