import { Drawer, Typography } from "@mui/material";
import type { ReactNode } from "react";

import { useBackHandler } from "@app/lib/backButton.ts";

/** 從底部拉出、有標題與說明的面板 */
export function BottomSheet({
  open,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useBackHandler(open, onClose);
  return (
    <Drawer
      anchor="bottom"
      onClose={onClose}
      open={open}
      slotProps={{
        paper: {
          "aria-label": title,
          role: "dialog",
          sx: {
            bgcolor: "background.default",
            borderRadius: "28px 28px 0 0",
            maxHeight: "85dvh",
            pb: "calc(20px + var(--safe-bottom))",
            pt: 3,
            px: 2.5,
          },
        },
      }}
    >
      <Typography component="h2" fontSize={20} fontWeight={900}>
        {title}
      </Typography>
      <Typography color="text.secondary" fontSize={13} sx={{ mb: 1 }}>
        {description}
      </Typography>
      {children}
    </Drawer>
  );
}
