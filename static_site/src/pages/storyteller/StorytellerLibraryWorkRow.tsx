import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import {
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Link,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router-dom";
import {
  useSaveFavoriteProjectVisibility,
  useSaveStorytellerProjectFavorite,
} from "@/apis/storyteller.ts";
import { StorytellerMascotDialog } from "@/components/storyteller/StorytellerMascotDialog.tsx";
import {
  formatStorytellerDate,
  storytellerReaderPath,
} from "@/data/storyteller.ts";
import { storytellerCoverObjectPosition } from "@/helpers/storytellerCover.ts";
import { readerStoryPath } from "@/helpers/storytellerReaderPaths.ts";
import type { StorytellerLibraryWork } from "@/types/storyteller.ts";

type Notify = (message: string, severity?: "success" | "error") => void;

// 各狀態的主要按鈕文案：有更新讀新的、讀到一半接著讀、還沒讀開始讀、讀完重讀
const actionKey = {
  updated: "readNew",
  reading: "continue",
  unread: "start",
  done: "reread",
} as const;

// 書架的一列作品：封面、作品名與標籤、新章節、上次讀到哪與進度，右邊是主要按鈕與「更多」選單。
// 「更多」裡放的是原本「我的追蹤」頁上的操作（取消追蹤、公開／不公開），沒追蹤的作品只有「追蹤」。
export function StorytellerLibraryWorkRow({
  work,
  onNotify,
}: {
  work: StorytellerLibraryWork;
  onNotify: Notify;
}) {
  const { t, i18n } = useTranslation();
  const { project, last_read: lastRead, update } = work;
  const saveFavorite = useSaveStorytellerProjectFavorite(project.public_id);
  const saveVisibility = useSaveFavoriteProjectVisibility(project.public_id);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const hidden = project.favorite_hidden ?? false;
  const basePath = storytellerReaderPath(project);
  // 主要按鈕去哪：有新章節就去新的那一話，否則回到上次讀的那一話；都沒有就到作品首頁
  const targetStory = update?.story_public_id ?? lastRead?.story_public_id;
  const actionPath =
    targetStory && work.status !== "done"
      ? readerStoryPath(basePath, targetStory)
      : basePath;
  const authors = project.authors?.map((author) => author.pen_name).join("、");
  const failed = () => onNotify(t("web.library.messages.failed"), "error");

  function setFollowed(followed: boolean) {
    saveFavorite.mutate(followed, {
      onSuccess: () =>
        onNotify(
          t(`web.library.messages.${followed ? "followed" : "unfollowed"}`),
        ),
      onError: failed,
    });
  }

  return (
    <Paper variant="outlined" sx={{ borderRadius: 1, p: { xs: 1.5, sm: 2 } }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "56px minmax(0, 1fr)", sm: "64px minmax(0, 1fr) auto" },
          columnGap: 2,
          rowGap: 1.5,
          alignItems: "center",
        }}
      >
        <Box
          component={RouterLink}
          to={basePath}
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
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
            <Link
              component={RouterLink}
              to={basePath}
              underline="hover"
              color="text.primary"
              fontWeight={800}
              sx={{ minWidth: 0, overflowWrap: "anywhere" }}
            >
              {project.name}
            </Link>
            {work.status === "updated" && (
              <Chip size="small" color="info" variant="outlined" label={t("web.library.tags.updated")} />
            )}
            {work.status === "done" && (
              <Chip size="small" color="success" variant="outlined" label={t("web.library.tags.done")} />
            )}
            {work.followed && (
              <Chip size="small" variant="outlined" label={t("web.library.tags.followed")} />
            )}
            {work.followed && hidden && (
              <Chip size="small" color="warning" variant="outlined" label={t("web.library.tags.hidden")} />
            )}
          </Stack>
          {authors && (
            <Typography variant="body2" color="text.secondary" noWrap>
              {authors}
            </Typography>
          )}
          {update && (
            <Typography variant="body2">
              {update.count > 1
                ? t("web.library.updateMore", { title: update.title, count: update.count })
                : t("web.library.update", { title: update.title })}
            </Typography>
          )}
          {lastRead && (
            <>
              <Typography variant="body2" color={update ? "text.secondary" : "text.primary"}>
                {t("web.library.readAt", { title: lastRead.title })}
              </Typography>
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <LinearProgress
                  variant="determinate"
                  value={lastRead.progress}
                  sx={{ flex: 1, height: 6, borderRadius: 3 }}
                />
                <Typography variant="caption" color="text.secondary" noWrap>
                  {lastRead.progress}% · {formatStorytellerDate(lastRead.read_at, i18n.language)}
                </Typography>
              </Stack>
            </>
          )}
        </Stack>
        {/* 手機寬度放不下第三欄，按鈕換到下一列、跟文字欄對齊 */}
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.5}
          sx={{ gridColumn: { xs: "2", sm: "auto" } }}
        >
          <Button
            component={RouterLink}
            to={actionPath}
            variant={work.status === "done" ? "outlined" : "contained"}
            sx={{ whiteSpace: "nowrap", flex: { xs: 1, sm: "none" } }}
          >
            {t(`web.library.actions.${actionKey[work.status]}`)}
          </Button>
          <IconButton
            aria-label={t("web.library.menu.more")}
            onClick={(event) => setMenuAnchor(event.currentTarget)}
          >
            <MoreHorizIcon />
          </IconButton>
        </Stack>
      </Box>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
      >
        {work.followed
          ? [
              <MenuItem
                key="visibility"
                disabled={saveVisibility.isPending}
                onClick={() => {
                  setMenuAnchor(null);
                  saveVisibility.mutate(!hidden, {
                    onSuccess: () =>
                      onNotify(
                        t(`web.library.messages.${hidden ? "madePublic" : "madePrivate"}`),
                      ),
                    onError: failed,
                  });
                }}
              >
                {t(`web.library.menu.${hidden ? "makePublic" : "makePrivate"}`)}
              </MenuItem>,
              <MenuItem
                key="unfollow"
                onClick={() => {
                  setMenuAnchor(null);
                  setConfirmOpen(true);
                }}
              >
                {t("web.library.menu.unfollow")}
              </MenuItem>,
            ]
          : (
              <MenuItem
                disabled={saveFavorite.isPending}
                onClick={() => {
                  setMenuAnchor(null);
                  setFollowed(true);
                }}
              >
                {t("web.library.menu.follow")}
              </MenuItem>
            )}
      </Menu>

      {/* 取消追蹤先確認：追蹤了但還沒讀的作品，取消後會直接從書架消失 */}
      <StorytellerMascotDialog
        open={confirmOpen}
        state="neutral"
        title={t("web.library.unfollowConfirm.title", { name: project.name })}
        onClose={() => setConfirmOpen(false)}
        actions={
          <>
            <Button onClick={() => setConfirmOpen(false)}>
              {t("web.library.unfollowConfirm.keep")}
            </Button>
            <Button
              variant="contained"
              disabled={saveFavorite.isPending}
              onClick={() => {
                setConfirmOpen(false);
                setFollowed(false);
              }}
            >
              {t("web.library.unfollowConfirm.confirm")}
            </Button>
          </>
        }
      />
    </Paper>
  );
}
