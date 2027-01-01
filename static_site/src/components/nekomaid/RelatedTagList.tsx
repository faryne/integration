import AddIcon from "@mui/icons-material/Add";
import BlockIcon from "@mui/icons-material/Block";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Box, Button, IconButton, Paper, Typography } from "@mui/material";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";

import { nekomaidSurface } from "@/components/nekomaid/nekomaidTheme.ts";

const collapsedCount = 18;

/** 電腦版左側的相關 tag：點名稱是包含，右邊的按鈕是不包含；先顯示 18 個 */
export function RelatedTagList({
  tags,
  tagPath,
}: {
  tags: string[];
  /** 加上這個 tag 之後的網址 */
  tagPath: (tag: string, state: "include" | "exclude") => string;
}) {
  const [expanded, setExpanded] = useState(false);
  if (tags.length === 0) return null;

  return (
    <Paper
      aria-label="相關 tag"
      component="nav"
      sx={{ borderRadius: 2, px: 0.75, py: 2 }}
      variant="outlined"
    >
      <Typography component="h2" fontWeight={700} sx={{ mb: 1, mx: 1.25 }}>
        相關 tag
      </Typography>
      {(expanded ? tags : tags.slice(0, collapsedCount)).map((tag) => (
        <Box key={tag} sx={{ alignItems: "center", display: "flex" }}>
          <Box
            aria-label={`包含 ${tag}`}
            component={RouterLink}
            sx={{
              borderRadius: 1.2,
              color: "text.primary",
              display: "flex",
              flex: 1,
              fontSize: 14,
              fontWeight: 500,
              gap: 0.75,
              lineHeight: "20px",
              minWidth: 0,
              px: 1.25,
              py: 1.25,
              textDecoration: "none",
              "&:hover, &:focus-visible": { bgcolor: nekomaidSurface.soft },
            }}
            to={tagPath(tag, "include")}
          >
            <AddIcon
              sx={{ color: "primary.main", flexShrink: 0, fontSize: 18 }}
            />
            <Box
              component="span"
              sx={{ minWidth: 0, overflowWrap: "anywhere" }}
            >
              {tag}
            </Box>
          </Box>
          <IconButton
            aria-label={`不包含 ${tag}`}
            component={RouterLink}
            sx={{ color: "text.secondary", flexShrink: 0, p: 1.25 }}
            title="不包含"
            to={tagPath(tag, "exclude")}
          >
            <BlockIcon sx={{ fontSize: 16 }} />
          </IconButton>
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
