import { Button, Snackbar } from "@mui/material";

import { hideSnack, useSnack } from "@app/lib/snack.ts";

/** 全 App 共用的底部提示 */
export function SnackHost() {
  const { message, action, key } = useSnack();
  return (
    <Snackbar
      action={
        action && (
          <Button
            color="secondary"
            onClick={() => {
              hideSnack();
              action.onClick();
            }}
          >
            {action.label}
          </Button>
        )
      }
      // 有按鈕時多留一點時間按
      autoHideDuration={action ? 6000 : 3000}
      key={key}
      message={message}
      onClose={(_event, reason) => reason !== "clickaway" && hideSnack()}
      open={Boolean(message)}
      sx={{ mb: "var(--tab-bar-height)" }}
    />
  );
}
