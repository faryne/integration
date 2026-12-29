import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Box, IconButton, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

/** 不在底部分頁裡的頁面：返回鍵與標題 */
export function SubPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  /** 右邊的按鈕 */
  action?: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <Stack alignItems="center" direction="row" sx={{ ml: -1.5 }}>
      <IconButton aria-label="返回" onClick={() => navigate(-1)}>
        <ArrowBackIcon />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="h1" fontWeight={900} noWrap variant="h6">
          {title}
        </Typography>
        {description && (
          <Typography color="text.secondary" fontSize={13}>
            {description}
          </Typography>
        )}
      </Box>
      {action}
    </Stack>
  );
}
