import LocalLibraryOutlinedIcon from "@mui/icons-material/LocalLibraryOutlined";
import PersonIcon from "@mui/icons-material/Person";
import {
  Button,
  Chip,
  Grid,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import {
  useStorytellerLibraryAuthors,
  useStorytellerLibraryWorks,
} from "@/apis/storyteller/readerHome.ts";
import { CustomEmptyState } from "@/components/common/CustomEmptyState.tsx";
import { CustomSnackbar } from "@/components/common/CustomSnackbar.tsx";
import { formatStorytellerDate } from "@/data/storyteller.ts";
import { steamloomPostPath } from "@/helpers/steamloom.ts";
import { StorytellerFavoriteAuthorCard } from "@/pages/storyteller/StorytellerFavoriteAuthorCard.tsx";
import { StorytellerLibraryWorkRow } from "@/pages/storyteller/StorytellerLibraryWorkRow.tsx";
import { StorytellerLoading } from "@/pages/storyteller/StorytellerShell.tsx";
import type { StorytellerLibraryWorkStatus } from "@/types/storyteller.ts";

type WorkFilter = "all" | StorytellerLibraryWorkStatus;
const workFilters: WorkFilter[] = ["all", "updated", "reading", "unread", "done"];

// 讀者工作台的「書架」：把原本的我的追蹤、繼續閱讀、追蹤動態併成一頁。
//   - 作品：追蹤中與讀過的作品，一部一列，同時看得到有沒有追蹤、讀到哪、有沒有新章節。
//   - 作者：追蹤中的作者，各自掛最新一則貼文。
// 登入狀態已由 Home.tsx 統一擋過，這裡不用再判斷 session。
export function StorytellerLibraryPanel() {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<"works" | "authors">("works");
  const [filter, setFilter] = useState<WorkFilter>("all");
  const [snack, setSnack] = useState<{
    message: string;
    severity: "success" | "error";
  }>({ message: "", severity: "success" });
  const notify = (message: string, severity: "success" | "error" = "success") =>
    setSnack({ message, severity });
  const works = useStorytellerLibraryWorks();
  const authors = useStorytellerLibraryAuthors();
  const active = tab === "works" ? works : authors;
  const [errorDismissed, setErrorDismissed] = useState(false);
  const shownWorks = (works.data ?? []).filter(
    (work) => filter === "all" || work.status === filter,
  );

  return (
    <Stack spacing={2}>
      <Tabs
        value={tab}
        onChange={(_, value: "works" | "authors") => setTab(value)}
      >
        <Tab value="works" label={t("web.library.tabs.works")} />
        <Tab value="authors" label={t("web.library.tabs.authors")} />
      </Tabs>

      {active.isLoading ? (
        <StorytellerLoading label={t("web.common.loading")} />
      ) : tab === "works" ? (
        (works.data ?? []).length === 0 ? (
          <CustomEmptyState
            icon={<LocalLibraryOutlinedIcon fontSize="large" />}
            title={t("web.library.empty.works")}
          />
        ) : (
          <>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {workFilters.map((item) => (
                <Chip
                  key={item}
                  clickable
                  size="small"
                  color={filter === item ? "primary" : "default"}
                  variant={filter === item ? "filled" : "outlined"}
                  label={t(`web.library.filters.${item}`)}
                  onClick={() => setFilter(item)}
                />
              ))}
            </Stack>
            {shownWorks.length === 0 ? (
              <CustomEmptyState
                icon={<LocalLibraryOutlinedIcon fontSize="large" />}
                title={t("web.library.empty.filtered")}
              />
            ) : (
              <Stack spacing={1.5}>
                {shownWorks.map((work) => (
                  <StorytellerLibraryWorkRow
                    key={work.project.public_id}
                    work={work}
                    onNotify={notify}
                  />
                ))}
              </Stack>
            )}
          </>
        )
      ) : (authors.data ?? []).length === 0 ? (
        <CustomEmptyState
          icon={<PersonIcon fontSize="large" />}
          title={t("web.library.empty.authors")}
        />
      ) : (
        <Grid container spacing={2}>
          {/* 同一位作者可能本人與筆名各追蹤一次，key 要帶上追蹤身份 */}
          {(authors.data ?? []).map((author) => (
            <Grid
              key={`${author.as ?? ""}:${author.pen_name}`}
              size={{ xs: 12, md: 6, lg: 4 }}
            >
              <StorytellerFavoriteAuthorCard
                author={author}
                canToggleVisibility
                unfollowAs={author.as}
                onNotify={notify}
                footer={
                  author.latest_post && (
                    <Stack spacing={0.5}>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {author.latest_post.excerpt}
                      </Typography>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        {author.latest_post.fresh && (
                          <Chip
                            size="small"
                            color="info"
                            variant="outlined"
                            label={t("web.library.author.fresh")}
                          />
                        )}
                        <Typography variant="caption" color="text.secondary">
                          {formatStorytellerDate(
                            author.latest_post.created_at,
                            i18n.language,
                          )}
                        </Typography>
                        <Button
                          size="small"
                          component={RouterLink}
                          to={steamloomPostPath(
                            author.pen_name,
                            author.latest_post.public_id,
                          )}
                          sx={{ ml: "auto !important" }}
                        >
                          {t("web.library.author.viewPost")}
                        </Button>
                      </Stack>
                    </Stack>
                  )
                }
              />
            </Grid>
          ))}
        </Grid>
      )}

      <CustomSnackbar
        open={Boolean(snack.message)}
        message={snack.message}
        severity={snack.severity}
        onClose={() => setSnack((current) => ({ ...current, message: "" }))}
      />
      <CustomSnackbar
        open={active.isError && !errorDismissed}
        message={t("web.library.errors.load")}
        severity="error"
        onClose={() => setErrorDismissed(true)}
      />
    </Stack>
  );
}
