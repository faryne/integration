import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";

import { releaseNoteItems } from "@/helpers/nekomaidAppRelease.ts";
import type { NekomaidAppRelease } from "@/types/nekomaidAppRelease.ts";

/** App 最新版的更新內容；預設收合，展開後一項一行 */
export function AppReleaseNotes({ release }: { release: NekomaidAppRelease }) {
  const items = releaseNoteItems(release.notes);
  if (items.length === 0) return null;

  return (
    // 外面包一層：Accordion 展開時會把自己的 margin 歸零，吃掉 Stack 的間距
    <Box>
      <Accordion
        disableGutters
        elevation={0}
        sx={{
          border: "1px solid",
          borderColor: "divider",
          "&, &:first-of-type, &:last-of-type": { borderRadius: "14px" },
          "&::before": { display: "none" },
        }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography fontSize={14} fontWeight={700}>
            {release.version} 更新內容（
            {dayjs(release.published_at).format("YYYY/MM/DD")}）
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>
          <Box
            component="ul"
            sx={{
              color: "text.secondary",
              fontSize: 14,
              lineHeight: 1.7,
              m: 0,
              overflowWrap: "anywhere",
              pl: 2.5,
            }}
          >
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </Box>
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}
