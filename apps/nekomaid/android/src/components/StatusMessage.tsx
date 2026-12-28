import { Button, Stack, Typography } from "@mui/material";

/** 空結果、載入失敗這類整頁說明 */
export function StatusMessage({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <Stack alignItems="center" spacing={1.5} sx={{ px: 4, py: 10 }}>
      <Typography component="p" fontWeight={900} variant="h6">
        {title}
      </Typography>
      <Typography align="center" sx={{ opacity: 0.75 }} variant="body2">
        {description}
      </Typography>
      <Button onClick={onAction} variant="contained">
        {actionLabel}
      </Button>
    </Stack>
  );
}
