import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { Box, Dialog, IconButton, InputBase, Stack } from "@mui/material";
import { type FormEvent, useState } from "react";

import { pickTag } from "@/components/nekomaid/search/searchConditions.ts";
import { SearchSuggestions } from "@/components/nekomaid/search/SearchSuggestions.tsx";
import { useBackHandler } from "@app/lib/backButton.ts";
import type { SearchFilters } from "@app/lib/searchFilters.ts";

interface SearchFormProps {
  filters: SearchFilters;
  rating: string;
  onSearch: (next: SearchFilters) => void;
  onClose: () => void;
}

function SearchForm({ filters, rating, onSearch, onClose }: SearchFormProps) {
  const [keyword, setKeyword] = useState(filters.keyword);
  const search = () => onSearch({ ...filters, keyword });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    search();
  };
  return (
    <>
      <Stack
        alignItems="center"
        component="form"
        direction="row"
        onSubmit={submit}
        role="search"
        spacing={0.5}
        sx={{
          flex: "none",
          pb: 1.5,
          pl: 0.5,
          pr: 1.5,
          pt: "calc(12px + var(--safe-top))",
        }}
      >
        <IconButton aria-label="返回" onClick={onClose}>
          <ArrowBackIcon />
        </IconButton>
        <Box
          sx={{
            alignItems: "center",
            bgcolor: "background.paper",
            border: 2,
            borderColor: "primary.main",
            borderRadius: 6,
            color: "text.secondary",
            display: "flex",
            flex: 1,
            height: 48,
            minWidth: 0,
            pl: 1.75,
          }}
        >
          <SearchIcon fontSize="small" />
          <InputBase
            autoFocus
            inputProps={{
              "aria-label": "搜尋 tag、標題、畫師",
              autoComplete: "off",
              enterKeyHint: "search",
            }}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="搜尋 tag、標題、畫師"
            sx={{ flex: 1, fontSize: 16, minWidth: 0, pl: 1 }}
            value={keyword}
          />
          {keyword && (
            <IconButton
              aria-label="清除輸入"
              onClick={() => setKeyword("")}
              sx={{ height: 44, width: 44 }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
      </Stack>
      <Box
        sx={{
          bgcolor: "background.paper",
          // borderTop 會重設顏色，所以要放在前面
          borderTop: 1,
          borderColor: "divider",
          flex: 1,
          overflowY: "auto",
          pb: "var(--safe-bottom)",
        }}
      >
        <SearchSuggestions
          onAuthor={onClose}
          onKeyword={search}
          onTag={(tag, state) => onSearch(pickTag(filters, tag, state))}
          query={keyword}
          rating={rating}
        />
      </Box>
    </>
  );
}

/** 點頁首的搜尋框後：輸入框留在原位，下面整頁列出建議 */
export function SearchDialog({
  open,
  ...form
}: SearchFormProps & { open: boolean }) {
  useBackHandler(open, form.onClose);
  return (
    <Dialog
      aria-label="搜尋"
      fullScreen
      onClose={form.onClose}
      open={open}
      slotProps={{ paper: { sx: { bgcolor: "background.default" } } }}
      transitionDuration={0}
    >
      {/* 關閉後會卸載內容，下次打開就用目前的關鍵字重新填 */}
      <SearchForm {...form} />
    </Dialog>
  );
}
