import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Box, Button, Paper, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";

import { nekomaidSurface } from "@/components/nekomaid/nekomaidTheme.ts";

const collapsedCount = 18;

/** 電腦版左側的相關 tag：直向清單，先顯示 18 個 */
export function RelatedTagList({
  tags,
  tagPath,
}: {
  tags: string[];
  tagPath: (tag: string) => string;
}) {
  const [expanded, setExpanded] = useState(false);
  if (tags.length === 0) return null;

  return (
    <Paper
      aria-label="相關 tag"
      component="nav"
      sx={{ borderRadius: 2, px: 1, py: 2 }}
      variant="outlined"
    >
      <Typography component="h2" fontWeight={700} sx={{ mb: 1, mx: 1.5 }}>
        相關 tag
      </Typography>
      {(expanded ? tags : tags.slice(0, collapsedCount)).map((tag) => (
        <Box
          component={RouterLink}
          key={tag}
          sx={{
            borderRadius: 1.2,
            color: "text.primary",
            display: "flex",
            fontSize: 14,
            fontWeight: 500,
            lineHeight: "20px",
            px: 1.5,
            py: 1.25,
            textDecoration: "none",
            "&:hover, &:focus-visible": { bgcolor: nekomaidSurface.soft },
          }}
          to={tagPath(tag)}
        >
          <Box
            aria-hidden
            component="span"
            sx={{ color: "primary.main", flexShrink: 0, width: 18 }}
          >
            #
          </Box>
          <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
            {tag}
          </Box>
        </Box>
      ))}
      {tags.length > collapsedCount && (
        <Button
          aria-expanded={expanded}
          endIcon={
            <ExpandMoreIcon
              sx={{ transform: expanded ? "rotate(180deg)" : "none" }}
            />
          }
          onClick={() => setExpanded((prev) => !prev)}
          sx={{ px: 1.5 }}
        >
          {expanded ? "收合" : `顯示全部 ${tags.length} 個`}
        </Button>
      )}
    </Paper>
  );
}
