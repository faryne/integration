import LinkOffIcon from "@mui/icons-material/LinkOff";
import {
  Autocomplete,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useEditorLores,
  useEditorStories,
} from "@/pages/storyteller/StorytellerEditorDataContext.ts";
import {
  isSafeHref,
  LORE_URI_PREFIX,
  loreIdFromHref,
  STORY_URI_PREFIX,
  storyIdFromHref,
} from "./wysiwygCore/whitelist";

export type LinkMode = "url" | "lore" | "story";

// 編輯器的「加連結／編輯連結」對話框：可以連到外部網址、同專案的某則設定
// （href="steamloom-lore://<id>"，讀者點了會開設定摘要小卡），或同專案的另一篇故事
// （href="steamloom-story://<id>"，讀者點了直接開那篇故事）。
// 開啟時依既有連結預填：既有連結是設定／故事連結就直接切到對應模式。
// 父層每次開啟都換 key 重新掛載，所以預填只在初始化 state 時做一次就好。
export function StorytellerWysiwygLinkDialog({
  open,
  initialHref,
  initialTarget,
  initialMode,
  projectPublicId,
  onClose,
  onConfirm,
  onRemove,
}: {
  open: boolean;
  initialHref?: string;
  initialTarget?: string;
  // 從「連到設定」入口打開時直接進設定模式；沒指定就依既有連結判斷
  initialMode?: LinkMode;
  // 沒有專案（例如 WYSIWYG 示範頁）時不提供「設定」「故事」模式
  projectPublicId?: string;
  onClose: () => void;
  onConfirm: (href: string, target?: "_blank") => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const initialLoreId = initialHref ? loreIdFromHref(initialHref) : undefined;
  const initialStoryId = initialHref ? storyIdFromHref(initialHref) : undefined;
  const [mode, setMode] = useState<LinkMode>(
    initialMode ?? (initialLoreId ? "lore" : initialStoryId ? "story" : "url"),
  );
  const [hrefDraft, setHrefDraft] = useState(
    initialLoreId || initialStoryId ? "" : (initialHref ?? ""),
  );
  const [openInNewTab, setOpenInNewTab] = useState(initialTarget === "_blank");
  const [loreId, setLoreId] = useState(initialLoreId ?? "");
  const [storyId, setStoryId] = useState(initialStoryId ?? "");
  const loresQuery = useEditorLores(projectPublicId);
  const storiesQuery = useEditorStories(projectPublicId);
  const stories = storiesQuery.data ?? [];
  const hadExistingLink = Boolean(initialHref);
  const url = hrefDraft.trim();
  const valid =
    mode === "lore"
      ? (loresQuery.data ?? []).some((lore) => lore.public_id === loreId)
      : mode === "story"
        ? stories.some((story) => story.public_id === storyId)
        : isSafeHref(url);

  const confirm = () => {
    if (!valid) return;
    if (mode === "lore") {
      onConfirm(`${LORE_URI_PREFIX}${loreId}`);
    } else if (mode === "story") {
      onConfirm(`${STORY_URI_PREFIX}${storyId}`);
    } else {
      onConfirm(url, openInNewTab ? "_blank" : undefined);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {hadExistingLink
          ? t("writer:editor.commands.link.active")
          : mode === "lore"
            ? t("writer:editor.commands.lore-link.label")
            : mode === "story"
              ? t("writer:editor.commands.story-link.label")
              : t("writer:editor.commands.link.label")}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          {projectPublicId && (
            <ToggleButtonGroup
              exclusive
              size="small"
              value={mode}
              onChange={(_, value: LinkMode | null) => value && setMode(value)}
            >
              <ToggleButton value="url">{t("writer:editor.link.url")}</ToggleButton>
              <ToggleButton value="lore">{t("writer:editor.link.lore")}</ToggleButton>
              <ToggleButton value="story">{t("writer:editor.link.story")}</ToggleButton>
            </ToggleButtonGroup>
          )}
          {/* key 分開：兩種挑選器在同一個位置，不給 key 的話切換模式會沿用上一個的輸入字 */}
          {mode === "lore" ? (
            <LinkTargetPicker
              key="lore"
              options={loresQuery.data ?? []}
              loading={loresQuery.isLoading}
              value={loreId}
              onChange={setLoreId}
              label={t("writer:editor.link.selectLore")}
              emptyText={t("writer:editor.link.noLore")}
              noMatchText={t("writer:editor.link.noMatch")}
              helpText={t("writer:editor.link.loreHelp")}
            />
          ) : mode === "story" ? (
            <LinkTargetPicker
              key="story"
              options={stories}
              loading={storiesQuery.isLoading}
              value={storyId}
              onChange={setStoryId}
              label={t("writer:editor.link.selectStory")}
              emptyText={t("writer:editor.link.noStory")}
              noMatchText={t("writer:editor.link.noStoryMatch")}
              helpText={t("writer:editor.link.storyHelp")}
            />
          ) : (
            <>
              <TextField
                autoFocus
                fullWidth
                label={t("writer:editor.link.url")}
                placeholder="https://..."
                value={hrefDraft}
                onChange={(event) => setHrefDraft(event.target.value)}
                error={url !== "" && !isSafeHref(url)}
                helperText={
                  url !== "" && !isSafeHref(url)
                    ? t("writer:editor.link.urlHelp")
                    : undefined
                }
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={openInNewTab}
                    onChange={(event) => setOpenInNewTab(event.target.checked)}
                  />
                }
                label={t("writer:editor.link.newTab")}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {hadExistingLink && (
          <Button
            color="error"
            onClick={onRemove}
            startIcon={<LinkOffIcon fontSize="small" />}
            sx={{ mr: "auto" }}
          >
            {t("writer:editor.removeLink")}
          </Button>
        )}
        <Button onClick={onClose}>{t("writer:common.cancel")}</Button>
        <Button variant="contained" onClick={confirm} disabled={!valid}>
          {hadExistingLink
            ? t("writer:editor.link.update")
            : t("writer:editor.link.create")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface LinkTargetOption {
  public_id: string;
  title: string;
  status: string;
}

// 設定／故事連結共用的目標挑選器：從清單挑一個，未公開的標「（未公開）」
function LinkTargetPicker({
  options,
  loading,
  value,
  onChange,
  label,
  emptyText,
  noMatchText,
  helpText,
}: {
  options: LinkTargetOption[];
  loading: boolean;
  value: string;
  onChange: (publicId: string) => void;
  label: string;
  emptyText: string;
  noMatchText: string;
  helpText: string;
}) {
  const { t } = useTranslation();
  // 輸入框文字自己管理：手動打字時要清掉選取，但不能讓 Autocomplete 跟著把打到一半的字清空
  const [input, setInput] = useState("");
  const selected = options.find((option) => option.public_id === value) ?? null;
  return (
    <>
      <Autocomplete
        options={options}
        value={selected}
        loading={loading}
        onChange={(_, option) => onChange(option?.public_id ?? "")}
        inputValue={input}
        // 選好之後又手動改字，就不再算選到那一個：必須重新從清單挑，送出鈕才會開啟
        onInputChange={(_, text, reason) => {
          // 清掉選取時 MUI 會用空字串觸發 reset，忽略它，打到一半的字才不會消失
          if (reason === "reset" && text === "") return;
          setInput(text);
          if (reason === "input") onChange("");
        }}
        getOptionLabel={(option) =>
          option.status === "completed"
            ? option.title
            : t("writer:editor.link.unpublished", { title: option.title })
        }
        isOptionEqualToValue={(option, current) =>
          option.public_id === current.public_id
        }
        noOptionsText={options.length === 0 ? emptyText : noMatchText}
        renderInput={(params) => <TextField {...params} autoFocus label={label} />}
      />
      <Typography variant="body2" color="text.secondary">
        {helpText}
      </Typography>
    </>
  );
}
