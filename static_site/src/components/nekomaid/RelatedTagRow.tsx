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
        // 滑到畫面邊緣，看得出來後面還有
        mr: { xs: -2, md: -4 },
        overflowX: "auto",
        pr: { xs: 2, md: 4 },
        scrollbarWidth: "none",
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
