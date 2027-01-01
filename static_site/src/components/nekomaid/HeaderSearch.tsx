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
import { SearchFilterFields } from "./SearchFilterFields.tsx";
import {
  activeFilters,
  emptySearch,
  normalizeSearch,
  useSearchDraft,
} from "./searchForm.ts";
import { useListSearch } from "./useListSearch.ts";

/**
 * 電腦版 header 的搜尋框。按 Enter 就搜尋，沒打字也可以（列出全部作品）；
 * 篩選面板裡的條件要送出才生效，點外面關掉就不算。
 */
export function HeaderSearch() {
  const { value, search } = useListSearch();
  const { draft, update } = useSearchDraft(value);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const panelId = useId();
  const activeCount = activeFilters(value).length;

  const close = () => {
    if (!open) return;
    setOpen(false);
    // 打到一半的 tag 留著，只還原沒套用的條件
    update({ ...value, tag: draft.tag });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setOpen(false);
    search(normalizeSearch(draft));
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
            inputProps={{ "aria-label": "搜尋 tag" }}
            onBlur={() => setFocused(false)}
            onChange={(event) => update({ tag: event.target.value })}
            onFocus={() => setFocused(true)}
            placeholder="搜尋 tag，按 Enter 搜尋"
            sx={{ flex: 1, minWidth: 0 }}
            value={draft.tag}
          />
          {focused && draft.tag && (
            <Box
              aria-hidden
              component="kbd"
              sx={{
                border: 1,
                borderColor: "divider",
                borderRadius: "6px",
                color: "text.secondary",
                flexShrink: 0,
                fontFamily: "inherit",
                fontSize: 12,
                mx: 1,
                px: 0.75,
              }}
            >
              Enter ↵
            </Box>
          )}
          <Button
            aria-controls={panelId}
            aria-expanded={open}
            onClick={() => (open ? close() : setOpen(true))}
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
                  onClick={() => update({ ...emptySearch, tag: draft.tag })}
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
