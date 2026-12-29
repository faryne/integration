import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import { IconButton, Stack, Typography } from "@mui/material";

const buttonSx = {
  border: "1px solid rgba(248,250,252,0.42)",
  color: "#f8fafc",
  height: 44,
  width: 44,
  "&.Mui-disabled": { color: "rgba(248,250,252,0.36)" },
};

/** 圖片下方精簡的翻頁列：上一張、目前張數、下一張 */
export function ViewerPager({
  index,
  count,
  onChange,
}: {
  index: number;
  count: number;
  onChange: (index: number) => void;
}) {
  return (
    <Stack
      alignItems="center"
      direction="row"
      // 點到按鈕旁邊的空隙時，不要觸發外層的放大圖片
      onClick={(event) => event.stopPropagation()}
      // Enter、空白鍵只按按鈕；左右鍵要放行，焦點在按鈕上時一樣能翻頁
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.stopPropagation();
        }
      }}
      spacing={1.75}
      sx={{ color: "#f8fafc", cursor: "default", mt: 0.5 }}
    >
      <IconButton
        aria-label="上一張"
        disabled={index <= 0}
        onClick={() => onChange(index - 1)}
        sx={buttonSx}
      >
        <ArrowBackIosNewIcon fontSize="small" />
      </IconButton>
      <Typography aria-live="polite" fontWeight={700} variant="body2">
        第 {index + 1} / {count} 張
      </Typography>
      <IconButton
        aria-label="下一張"
        disabled={index >= count - 1}
        onClick={() => onChange(index + 1)}
        sx={buttonSx}
      >
        <ArrowForwardIosIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}
