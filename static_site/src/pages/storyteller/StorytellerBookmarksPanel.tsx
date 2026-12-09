import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  Link,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import { useDeleteStorytellerStoryBookmark } from "@/apis/storyteller.ts";
import { useStorytellerLibraryBookmarks } from "@/apis/storyteller/readerHome.ts";
import { CustomEmptyState } from "@/components/common/CustomEmptyState.tsx";
import { CustomSnackbar } from "@/components/common/CustomSnackbar.tsx";
import { StorytellerMascotDialog } from "@/components/storyteller/StorytellerMascotDialog.tsx";
import { storytellerReaderEntryPath } from "@/data/storyteller.ts";
import { readerStoryPath } from "@/helpers/storytellerReaderPaths.ts";
import { StorytellerLibraryCover } from "@/pages/storyteller/StorytellerLibraryCover.tsx";
import { StorytellerLoading } from "@/pages/storyteller/StorytellerShell.tsx";
import type {
  StorytellerLibraryBookmarkGroup,
  StorytellerStoryBookmarkWithStory,
} from "@/types/storyteller.ts";

type Notify = (message: string, severity?: "success" | "error") => void;

// 一部作品底下的書籤。刪除書籤的 API 是掛在作品底下的，所以以作品為單位各自拿 mutation。
function BookmarkGroup({
  group,
  onNotify,
}: {
  group: StorytellerLibraryBookmarkGroup;
  onNotify: Notify;
}) {
  const { t } = useTranslation();
  const { project, bookmarks } = group;
  const deleteBookmark = useDeleteStorytellerStoryBookmark(project.public_id);
  const [removing, setRemoving] =
    useState<StorytellerStoryBookmarkWithStory | null>(null);
  const basePath = storytellerReaderEntryPath(project);

  return (
    <Paper variant="outlined" sx={{ borderRadius: 1 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.5 }}>
        <Box sx={{ width: 40, flexShrink: 0 }}>
          <StorytellerLibraryCover project={project} />
        </Box>
        <Stack sx={{ minWidth: 0 }}>
          <Link
            component={RouterLink}
            to={basePath}
            underline="hover"
            color="text.primary"
            fontWeight={800}
            sx={{ overflowWrap: "anywhere" }}
          >
            {project.name}
          </Link>
          <Typography variant="caption" color="text.secondary">
            {t("web.bookmarks.count", { count: bookmarks.length })}
          </Typography>
        </Stack>
      </Stack>
      {bookmarks.map((bookmark) => {
        const isImage = bookmark.content_type === "image";
        // 圖像書籤：頁面被刪掉就沒地方可去；文字書籤：綁的版本不是最新版代表內容改過
        const pageDeleted = isImage && (bookmark.page_sort ?? -1) < 0;
        const stale =
          !isImage && bookmark.story_version_id !== bookmark.latest_story_version_id;
        // 圖像書籤用網址的 # 直接開到那一頁；文字書籤帶 ?line=行號，閱讀頁會捲到那一行
        // （見 useReaderBookmarkTarget）。內容改過的書籤再帶 v=當時的版本，行號才對得上
        const storyPath = readerStoryPath(basePath, bookmark.story_public_id);
        const target = isImage
          ? `${storyPath}#${encodeURIComponent(bookmark.line_id)}`
          : `${storyPath}?line=${encodeURIComponent(bookmark.line_id)}${
              stale && bookmark.story_version_id
                ? `&v=${bookmark.story_version_id}`
                : ""
            }`;
        return (
          <Box key={bookmark.id}>
            <Divider />
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.5 }}>
              {isImage && bookmark.thumbnail_url && (
                <Box
                  component="img"
                  src={bookmark.thumbnail_url}
                  alt=""
                  sx={{
                    width: 46,
                    height: 46,
                    flexShrink: 0,
                    objectFit: "cover",
                    borderRadius: 0.75,
                  }}
                />
              )}
              <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                  <Typography variant="body2" fontWeight={700}>
                    {bookmark.story_title}
                  </Typography>
                  {stale && (
                    <Chip size="small" color="warning" variant="outlined" label={t("web.bookmarks.stale")} />
                  )}
                  {pageDeleted && (
                    <Chip size="small" color="warning" variant="outlined" label={t("web.bookmarks.pageDeleted")} />
                  )}
                </Stack>
                {isImage
                  ? !pageDeleted && (
                      <Typography variant="body2" color="text.secondary">
                        {t("web.bookmarks.page", { page: (bookmark.page_sort ?? 0) + 1 })}
                      </Typography>
                    )
                  : bookmark.line_preview && (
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
                        {bookmark.line_preview}
                      </Typography>
                    )}
              </Stack>
              {!pageDeleted && (
                <Button
                  component={RouterLink}
                  to={target}
                  size="small"
                  variant="outlined"
                  sx={{ whiteSpace: "nowrap" }}
                >
                  {t("web.bookmarks.go")}
                </Button>
              )}
              <Tooltip title={t("web.bookmarks.remove")}>
                <IconButton
                  size="small"
                  aria-label={t("web.bookmarks.remove")}
                  onClick={() => setRemoving(bookmark)}
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>
        );
      })}

      <StorytellerMascotDialog
        open={Boolean(removing)}
        state="neutral"
        title={t("web.bookmarks.removeConfirm.title")}
        onClose={() => setRemoving(null)}
        actions={
          <>
            <Button onClick={() => setRemoving(null)}>
              {t("web.bookmarks.removeConfirm.keep")}
            </Button>
            <Button
              variant="contained"
              disabled={deleteBookmark.isPending}
              onClick={() => {
                if (!removing) return;
                deleteBookmark.mutate(
                  {
                    storyPublicId: removing.story_public_id,
                    lineId: removing.line_id,
                    versionId: removing.story_version_id ?? undefined,
                  },
                  {
                    onSuccess: () => onNotify(t("web.bookmarks.messages.removed")),
                    onError: () =>
                      onNotify(t("web.bookmarks.messages.failed"), "error"),
                  },
                );
                setRemoving(null);
              }}
            >
              {t("web.bookmarks.removeConfirm.confirm")}
            </Button>
          </>
        }
      />
    </Paper>
  );
}

// 讀者工作台的「書籤」：把散在各作品閱讀頁裡的書籤集中成一頁，依作品分組。
// 登入狀態已由 Home.tsx 統一擋過，這裡不用再判斷 session。
export function StorytellerBookmarksPanel() {
  const { t } = useTranslation();
  const { data: groups = [], isLoading, isError } = useStorytellerLibraryBookmarks();
  const [snack, setSnack] = useState<{
    message: string;
    severity: "success" | "error";
  }>({ message: "", severity: "success" });
  const [errorDismissed, setErrorDismissed] = useState(false);

  return (
    <Stack spacing={2}>
      {isLoading ? (
        <StorytellerLoading label={t("web.common.loading")} />
      ) : groups.length === 0 ? (
        <CustomEmptyState
          icon={<BookmarkBorderIcon fontSize="large" />}
          title={t("web.bookmarks.empty")}
        />
      ) : (
        groups.map((group) => (
          <BookmarkGroup
            key={group.project.public_id}
            group={group}
            onNotify={(message, severity = "success") =>
              setSnack({ message, severity })
            }
          />
        ))
      )}
      <CustomSnackbar
        open={Boolean(snack.message)}
        message={snack.message}
        severity={snack.severity}
        onClose={() => setSnack((current) => ({ ...current, message: "" }))}
      />
      <CustomSnackbar
        open={isError && !errorDismissed}
        message={t("web.bookmarks.errors.load")}
        severity="error"
        onClose={() => setErrorDismissed(true)}
      />
    </Stack>
  );
}
