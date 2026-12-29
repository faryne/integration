import {
  Box,
  Button,
  Collapse,
  IconButton,
  InputBase,
  Paper,
  Stack,
} from "@mui/material";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import SearchIcon from "@mui/icons-material/Search";
import TuneIcon from "@mui/icons-material/Tune";
import { type FormEvent, useId, useState } from "react";
import { SearchFilterFields } from "./SearchFilterFields.tsx";
import {
  activeFilterLabels,
  type NekomaidSearchFormValue,
  normalizeSearch,
  useSearchDraft,
} from "./searchForm.ts";

/** 手機版搜尋：tag 搜尋框一直在最上面，其他條件按「篩選」才展開，搜尋後自動收合 */
export function CollapsibleSearchPanel({
  value,
  onSearch,
}: {
  value: NekomaidSearchFormValue;
  onSearch: (next: NekomaidSearchFormValue) => void;
}) {
  const { draft, update } = useSearchDraft(value);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const activeCount = activeFilterLabels(value).length;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // 收起手機鍵盤，才看得到結果
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setOpen(false);
    onSearch(normalizeSearch(draft));
  };

  return (
    <Box component="form" onSubmit={submit} role="search">
      <Stack direction="row" spacing={1}>
        <Paper
          sx={{
            alignItems: "center",
            borderRadius: "24px",
            display: "flex",
            flex: 1,
            height: 48,
            minWidth: 0,
          }}
          variant="outlined"
        >
          <InputBase
            inputProps={{ "aria-label": "搜尋 tag", enterKeyHint: "search" }}
            onChange={(event) => update({ tag: event.target.value })}
            placeholder="搜尋 tag"
            sx={{ flex: 1, minWidth: 0, pl: 2.25 }}
            value={draft.tag}
          />
          <IconButton
            aria-label="搜尋"
            color="primary"
            sx={{ height: 44, width: 44 }}
            type="submit"
          >
            <SearchIcon />
          </IconButton>
        </Paper>
        <Button
          aria-controls={panelId}
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          startIcon={<TuneIcon />}
          sx={{
            bgcolor: "background.paper",
            borderColor: "divider",
            color: "text.primary",
            flexShrink: 0,
            height: 48,
            px: 2,
          }}
          type="button"
          variant="outlined"
        >
          篩選
          {activeCount > 0 && (
            <Box
              aria-label={`已套用 ${activeCount} 項`}
              component="span"
              role="img"
              sx={{
                bgcolor: "primary.main",
                borderRadius: "11px",
                color: "primary.contrastText",
                fontSize: 12,
                height: 22,
                lineHeight: "22px",
                minWidth: 22,
                ml: 1,
              }}
            >
              {activeCount}
            </Box>
          )}
        </Button>
      </Stack>
      <Collapse id={panelId} in={open} unmountOnExit>
        <Paper sx={{ borderRadius: 2, mt: 1.5, p: 2 }} variant="outlined">
          <Stack spacing={1.75}>
            <SearchFilterFields draft={draft} onChange={update} />
            <Stack direction="row" spacing={1}>
              <Button
                onClick={() => setOpen(false)}
                startIcon={<KeyboardArrowUpIcon />}
                sx={{ color: "text.primary", flexShrink: 0 }}
                type="button"
                variant="outlined"
              >
                收合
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
      </Collapse>
    </Box>
  );
}
