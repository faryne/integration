import { Snackbar } from "@mui/material";

import { hideSnack, useSnack } from "@app/lib/snack.ts";

/** 全 App 共用的底部提示 */
export function SnackHost() {
  const { message, key } = useSnack();
  return (
    <Snackbar
      autoHideDuration={3000}
      key={key}
      message={message}
      onClose={(_event, reason) => reason !== "clickaway" && hideSnack()}
      open={Boolean(message)}
      sx={{ mb: "var(--tab-bar-height)" }}
    />
  );
}
