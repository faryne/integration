import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { IconButton, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";

/** 不在底部分頁裡的頁面：返回鍵與標題 */
export function SubPageHeader({ title }: { title: string }) {
  const navigate = useNavigate();
  return (
    <Stack alignItems="center" direction="row" sx={{ ml: -1.5 }}>
      <IconButton aria-label="返回" onClick={() => navigate(-1)}>
        <ArrowBackIcon />
      </IconButton>
      <Typography component="h1" fontWeight={900} variant="h6">
        {title}
      </Typography>
    </Stack>
  );
}
