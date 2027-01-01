import SearchIcon from "@mui/icons-material/Search";
import TuneIcon from "@mui/icons-material/Tune";
import {
  Box,
  Button,
  ClickAwayListener,
  IconButton,
  InputBase,
  Paper,
  Stack,
} from "@mui/material";
import { type FormEvent, useId, useState } from "react";

import { nekomaidSurface } from "@/components/nekomaid/nekomaidTheme.ts";
import { pickTag } from "./search/searchConditions.ts";
import { SearchSuggestions } from "./search/SearchSuggestions.tsx";
import { SearchFilterFields } from "./SearchFilterFields.tsx";
import {
  activeFilters,
  emptySearch,
  type NekomaidSearchFormValue,
  normalizeSearch,
  useSearchDraft,
} from "./searchForm.ts";
import { useListSearch } from "./useListSearch.ts";

/**
 * 電腦版 header 的搜尋框。按 Enter 就在標題、tag、畫師裡找，打字時列出建議的 tag 與畫師；
 * 篩選面板裡的條件要送出才生效，點外面關掉就不算。
 */
export function HeaderSearch() {
  const { value, search } = useListSearch();
  const { draft, update } = useSearchDraft(value);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  // 打了字才列建議；送出、選完或點外面就收起來
  const [suggesting, setSuggesting] = useState(false);
  const panelId = useId();
  const activeCount = activeFilters(value).length;

  const close = () => {
    setSuggesting(false);
    if (!open) return;
    setOpen(false);
    // 打到一半的字留著，只還原沒套用的條件
    update({ ...value, keyword: draft.keyword });
  };

  const apply = (next: NekomaidSearchFormValue) => {
    setOpen(false);
    setSuggesting(false);
    search(normalizeSearch(next));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    apply(draft);
  };

  return (
    <ClickAwayListener onClickAway={close}>
      <Box
        component="form"
        onKeyDown={(event) => event.key === "Escape" && close()}
        onSubmit={submit}
        role="search"
        sx={{ flex: "1 1 320px", maxWidth: 560, position: "relative" }}
      >
        <Box
          sx={{
            alignItems: "center",
            bgcolor: "background.default",
            border: 1,
            borderColor: focused ? "primary.main" : "divider",
            borderRadius: "24px",
            display: "flex",
            height: 48,
            px: 0.5,
          }}
        >
          <IconButton aria-label="搜尋" type="submit">
            <SearchIcon fontSize="small" />
          </IconButton>
          <InputBase
            inputProps={{
              "aria-label": "搜尋 tag、標題、畫師",
              autoComplete: "off",
            }}
            onBlur={() => setFocused(false)}
            onChange={(event) => {
              update({ keyword: event.target.value });
              setOpen(false);
              setSuggesting(true);
            }}
            onFocus={() => setFocused(true)}
            placeholder="搜尋 tag、標題、畫師，按 Enter 搜尋"
            sx={{ flex: 1, minWidth: 0 }}
            value={draft.keyword}
          />
          <Button
            aria-controls={panelId}
            aria-expanded={open}
            onClick={() => {
              setSuggesting(false);
              if (open) close();
              else setOpen(true);
            }}
            startIcon={<TuneIcon />}
            sx={{
              color: "text.primary",
              flexShrink: 0,
              minHeight: 40,
              px: 1.5,
              ...(open && { bgcolor: nekomaidSurface.soft }),
            }}
            type="button"
          >
            篩選
            {activeCount > 0 && (
              <Box
                aria-label={`已套用 ${activeCount} 項`}
                component="span"
                role="img"
                sx={{
                  bgcolor: "primary.main",
                  borderRadius: "10px",
                  color: "primary.contrastText",
                  fontSize: 12,
                  lineHeight: "20px",
                  minWidth: 20,
                  ml: 0.75,
                }}
              >
                {activeCount}
              </Box>
            )}
          </Button>
        </Box>
        {suggesting && draft.keyword.trim() && (
          <Paper
            elevation={8}
            sx={{
              borderRadius: 2,
              left: 0,
              maxHeight: "calc(100vh - 120px)",
              mt: 1,
              overflowY: "auto",
              pb: 1,
              position: "absolute",
              right: 0,
              top: "100%",
              zIndex: "modal",
            }}
          >
            <SearchSuggestions
              hint={
                <Box
                  aria-hidden
                  component="kbd"
                  sx={{
                    border: 1,
                    borderColor: "#CDB9B2",
                    borderRadius: "6px",
                    color: "text.secondary",
                    flexShrink: 0,
                    fontFamily: "inherit",
                    fontSize: 12,
                    px: 0.75,
                  }}
                >
                  Enter ↵
                </Box>
              }
              onAuthor={() => {
                setSuggesting(false);
                update({ keyword: "" });
              }}
              onKeyword={() => apply(draft)}
              onTag={(tag, state) => {
                update({ keyword: "" });
                apply(pickTag(value, tag, state));
              }}
              query={draft.keyword}
              rating={value.rating}
            />
          </Paper>
        )}
        {open && (
          <Paper
            elevation={8}
            id={panelId}
            sx={{
              borderRadius: 2,
              left: 0,
              mt: 1,
              p: 2.5,
              position: "absolute",
              right: 0,
              top: "100%",
              zIndex: "modal",
            }}
          >
            <Stack spacing={2}>
              <SearchFilterFields draft={draft} onChange={update} />
              <Stack direction="row" spacing={1.25}>
                <Button
                  onClick={() =>
                    // 只清這個面板裡的條件，tag 在右邊的條件列拿掉
                    update({
                      ...emptySearch,
                      keyword: draft.keyword,
                      tags: draft.tags,
                      excludeTags: draft.excludeTags,
                    })
                  }
                  type="button"
                  variant="outlined"
                >
                  清除條件
                </Button>
                <Button
                  startIcon={<SearchIcon />}
                  sx={{ flex: 1 }}
                  type="submit"
                  variant="contained"
                >
                  套用並搜尋
                </Button>
              </Stack>
            </Stack>
          </Paper>
        )}
      </Box>
    </ClickAwayListener>
  );
}
