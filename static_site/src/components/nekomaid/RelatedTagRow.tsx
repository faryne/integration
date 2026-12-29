import { Box, Chip, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { nekomaidPath } from "@/helpers/nekomaid.ts";

/** 手機版的相關 tag：排成一列左右滑，不佔高度 */
export function RelatedTagRow({ tags }: { tags: string[] }) {
  if (tags.length === 0) {
    return null;
  }

  return (
    <Box
      aria-label="相關 tag"
      component="nav"
      sx={{
        alignItems: "center",
        display: "flex",
        gap: 1,
        overflowX: "auto",
        scrollbarWidth: "none",
        // 用滑鼠時留一條細捲軸，不然後面的 tag 拉不到
        "@media (pointer: fine)": { pb: 0.5, scrollbarWidth: "thin" },
      }}
    >
      <Typography
        aria-hidden
        color="text.secondary"
        sx={{ flexShrink: 0, fontSize: 13 }}
      >
        相關 tag
      </Typography>
      {tags.map((tag) => (
        <Chip
          clickable
          component={RouterLink}
          key={tag}
          label={tag}
          sx={{ flexShrink: 0 }}
          to={nekomaidPath(`?tag=${encodeURIComponent(tag)}`)}
          variant="outlined"
        />
      ))}
    </Box>
  );
}
