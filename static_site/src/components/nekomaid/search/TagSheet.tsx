import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import {
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  InputBase,
  Stack,
  Typography,
} from "@mui/material";
import { type FormEvent, useState } from "react";

import { useNekomaidTagSuggest } from "@/apis/nekomaid/search.ts";
import { useDebouncedValue } from "@/helpers/useDebouncedValue.ts";
import {
  maxTags,
  searchLimitMessage,
  type TagConditions,
  tagStateOf,
  withTag,
} from "./searchConditions.ts";
import { TagStateButtons } from "./TagStateButtons.tsx";

type TagSelection = Omit<TagConditions, "keyword">;

interface TagSheetProps {
  value: TagSelection;
  /** 相關 tag；還沒搜尋時是全站的熱門 tag */
  relatedTags: string[];
  relatedLabel: string;
  /** 只建議這個分級的作品用到的 tag */
  rating: string;
  onApply: (next: TagSelection) => void;
  onClose: () => void;
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Typography
      color="text.secondary"
      component="h3"
      fontSize={13}
      fontWeight={700}
      sx={{ pb: 0.5, pt: 1.5 }}
    >
      {children}
    </Typography>
  );
}

function TagSheetForm({
  value,
  relatedTags,
  relatedLabel,
  rating,
  onApply,
  onClose,
}: TagSheetProps) {
  const [draft, setDraft] = useState<TagSelection>({
    tags: value.tags,
    excludeTags: value.excludeTags,
  });
  // 「已選」列出打開時就有的與打字找到的；點相關 tag 時留在原位，才不會點錯
  const [listed, setListed] = useState([...value.tags, ...value.excludeTags]);
  // 清單也記住打開時的內容，背景更新列表時不會跳動
  const [related] = useState(() =>
    relatedTags.filter((tag) => tagStateOf(value, tag) === "none"),
  );
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState("");
  // 到上限時按鈕會停用，要說明原因
  const full = [
    draft.tags.length >= maxTags && "包含",
    draft.excludeTags.length >= maxTags && "不包含",
  ].filter(Boolean);
  const notice =
    inputError ||
    (full.length > 0 && `${full.join("、")}的 tag 已達上限 ${maxTags} 個。`);
  const typed = input.trim();
  const query = useDebouncedValue(typed, 300);
  const suggest = useNekomaidTagSuggest(typed && query, rating);
  const suggestions = suggest.data ?? [];

  const list = (tag: string) =>
    setListed((prev) => (prev.includes(tag) ? prev : [...prev, tag]));
  const row = (tag: string, count?: number) => {
    const state = tagStateOf(draft, tag);
    return (
      <Stack
        alignItems="center"
        direction="row"
        key={tag}
        spacing={1.25}
        sx={{ minHeight: 52 }}
      >
        <Box
          sx={{
            flex: 1,
            fontSize: 15,
            fontWeight: state === "none" ? 400 : 700,
            minWidth: 0,
            overflowWrap: "anywhere",
          }}
        >
          {tag}
          {count !== undefined && (
            <Box
              component="span"
              sx={{
                color: "text.secondary",
                fontSize: 13,
                fontWeight: 400,
                ml: 1,
                whiteSpace: "nowrap",
              }}
            >
              {count.toLocaleString()} 件
            </Box>
          )}
        </Box>
        <TagStateButtons
          canExclude={draft.excludeTags.length < maxTags}
          canInclude={draft.tags.length < maxTags}
          onChange={(next) => {
            if (typed) list(tag);
            setDraft((prev) => withTag(prev, tag, next));
            setInputError("");
          }}
          state={state}
          tag={tag}
        />
      </Stack>
    );
  };

  /** 按鍵盤的完成：清單裡沒有的 tag 也能加 */
  const addTyped = (event: FormEvent) => {
    event.preventDefault();
    if (!typed) return;
    // 站上有這個 tag 時用站上的大小寫
    const same = suggestions.find(
      ({ value: tag }) => tag.toLowerCase() === typed.toLowerCase(),
    );
    const tag = same?.value ?? typed;
    const next = withTag(draft, tag, "include");
    const limit = searchLimitMessage({ ...next, keyword: "" });
    setInputError(limit);
    if (limit) return;
    list(tag);
    setDraft(next);
    setInput("");
  };

  return (
    <>
      <Stack
        alignItems="center"
        direction="row"
        justifyContent="space-between"
        sx={{ pl: 2.5, pr: 1, pt: 1.5 }}
      >
        <Typography component="h2" fontSize={20} fontWeight={900}>
          tag
        </Typography>
        <IconButton
          aria-label="關閉"
          onClick={onClose}
          sx={{ color: "text.primary", height: 48, width: 48 }}
        >
          <CloseIcon />
        </IconButton>
      </Stack>
      <Box
        component="form"
        onSubmit={addTyped}
        sx={{
          alignItems: "center",
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          borderRadius: "24px",
          color: "text.secondary",
          display: "flex",
          flex: "none",
          height: 48,
          mx: 2,
          my: 0.5,
          pl: 1.75,
          pr: 0.5,
          "&:focus-within": { borderColor: "primary.main" },
        }}
      >
        <SearchIcon fontSize="small" />
        <InputBase
          inputProps={{
            "aria-label": "輸入其他 tag",
            autoComplete: "off",
            enterKeyHint: "done",
          }}
          onChange={(event) => {
            setInput(event.target.value);
            setInputError("");
          }}
          placeholder="輸入其他 tag"
          // 小於 16 px 時 iOS 會自動放大畫面
          sx={{ flex: 1, fontSize: 16, minWidth: 0, pl: 1 }}
          value={input}
        />
        {input && (
          <IconButton
            aria-label="清除輸入"
            onClick={() => {
              setInput("");
              setInputError("");
            }}
            sx={{ height: 44, width: 44 }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
      {notice && (
        <Typography
          color={inputError ? "error" : "text.secondary"}
          role="status"
          sx={{ px: 2.5, py: 0.5 }}
          variant="body2"
        >
          {notice}
        </Typography>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", pl: 2.5, pr: 2 }}>
        {typed ? (
          <>
            <SectionLabel>符合的 tag</SectionLabel>
            {suggestions.map(({ value: tag, count }) => row(tag, count))}
            {suggest.isSuccess && query === typed && !suggestions.length && (
              <Typography color="text.secondary" variant="body2">
                站上沒有這個 tag。
              </Typography>
            )}
            {suggest.isError && (
              <Typography color="text.secondary" variant="body2">
                讀不到建議的 tag。按鍵盤的完成，可以直接加上「{typed}」。
              </Typography>
            )}
          </>
        ) : (
          <>
            {listed.length > 0 && (
              <>
                <SectionLabel>已選</SectionLabel>
                {listed.map((tag) => row(tag))}
                <Divider sx={{ mt: 1 }} />
              </>
            )}
            {related.length > 0 && (
              <>
                <SectionLabel>{relatedLabel}</SectionLabel>
                {related
                  .filter((tag) => !listed.includes(tag))
                  .map((tag) => row(tag))}
              </>
            )}
          </>
        )}
      </Box>
      <Stack
        direction="row"
        spacing={1.25}
        sx={{
          borderTop: 1,
          borderColor: "divider",
          p: 2,
          pb: "calc(16px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))",
          pt: 1.5,
        }}
      >
        <Button
          onClick={() => {
            setDraft({ tags: [], excludeTags: [] });
            setInputError("");
          }}
          sx={{ flex: "none" }}
          variant="outlined"
        >
          清除 tag
        </Button>
        <Button fullWidth onClick={() => onApply(draft)} variant="contained">
          套用
        </Button>
      </Stack>
    </>
  );
}

/** 從底部拉出的 tag 選單：每個 tag 選「包含」或「不包含」，按套用才生效。手機版網頁與 App 共用 */
export function TagSheet({ open, ...form }: TagSheetProps & { open: boolean }) {
  return (
    <Drawer
      anchor="bottom"
      onClose={form.onClose}
      open={open}
      slotProps={{
        paper: {
          "aria-label": "tag",
          role: "dialog",
          sx: {
            bgcolor: "background.default",
            borderRadius: "28px 28px 0 0",
            height: "82dvh",
          },
        },
      }}
    >
      {/* Drawer 關閉後會卸載內容，下次打開就用目前的條件重新填 */}
      <TagSheetForm {...form} />
    </Drawer>
  );
}
