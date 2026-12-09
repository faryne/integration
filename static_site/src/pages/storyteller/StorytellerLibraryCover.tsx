import { Box } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { storytellerReaderEntryPath } from "@/data/storyteller.ts";
import { storytellerCoverObjectPosition } from "@/helpers/storytellerCover.ts";
import type { StorytellerProject } from "@/types/storyteller.ts";

// 讀者工作台列表用的小封面（書架的作品列、書籤總覽的作品標頭共用），點了到作品首頁。
// 沒有封面圖時只留一塊底色，不另外放佔位圖。
export function StorytellerLibraryCover({
  project,
}: {
  project: StorytellerProject;
}) {
  return (
    <Box
      component={RouterLink}
      to={storytellerReaderEntryPath(project)}
      aria-label={project.name}
      sx={{
        display: "block",
        aspectRatio: "3 / 4",
        borderRadius: 0.75,
        overflow: "hidden",
        bgcolor: "action.hover",
      }}
    >
      {project.cover_url && (
        <Box
          component="img"
          src={project.cover_url}
          alt=""
          sx={{
            width: 1,
            height: 1,
            objectFit: "cover",
            objectPosition: storytellerCoverObjectPosition(
              project.cover_layout,
              project.cover_focal_point,
            ),
          }}
        />
      )}
    </Box>
  );
}
