import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import TuneIcon from "@mui/icons-material/Tune";
import {
  Box,
  Button,
  ClickAwayListener,
  Collapse,
  IconButton,
  InputBase,
  Paper,
  Stack,
} from "@mui/material";
import { type FormEvent, useId, useState } from "react";

import {
  type FilterMenu,
  FilterMenus,
  type OpenMenu,
} from "./search/FilterMenus.tsx";
import { hasConditions, pickTag } from "./search/searchConditions.ts";
import { SearchSuggestions } from "./search/SearchSuggestions.tsx";
import { TagSheet } from "./search/TagSheet.tsx";
import {
  type NekomaidSearchFormValue,
  normalizeSearch,
  searchOptions,
  useSearchDraft,
} from "./searchForm.ts";
import { WallpaperFields } from "./WallpaperFields.tsx";

type MenuField = "rating" | "site" | "type";

const ratingMenuOptions = [
  // 沒選分級時也會列出 R18，要讓人看得出來
  { label: "全部（含 R18）", value: "" },
  ...searchOptions.rating.filter(({ value }) => value !== "1"),
];

/**
 * 手機版搜尋，跟 App 同一套：搜尋框、一排下拉選單（分級、來源、型態、tag），
 * 桌布尺寸放在「篩選」。下拉選單選了就生效，tag 與篩選要按套用。
 */
export function CompactSearch({
  value,
  relatedTags,
  fixedSite,
  onSearch,
}: {
  value: NekomaidSearchFormValue;
  relatedTags: string[];
  /** 來源站已經在網址路徑上，不能改 */
  fixedSite: boolean;
  onSearch: (next: NekomaidSearchFormValue) => void;
}) {
  const { draft, update } = useSearchDraft(value);
  const [filterOpen, setFilterOpen] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [menu, setMenu] = useState<OpenMenu<MenuField>>(null);
  const panelId = useId();
  const activeCount = [value.wallpaper, value.minWidth].filter(Boolean).length;

  const menus: FilterMenu<MenuField>[] = [
    {
      field: "rating",
      label: "分級",
      options: ratingMenuOptions,
      // 舊網址的「不分級」就是全部
      value: value.rating === "1" ? "" : value.rating,
    },
    ...(fixedSite
      ? []
      : [
          {
            field: "site" as const,
            label: "來源",
            options: searchOptions.site,
            value: value.site,
          },
        ]),
    {
      field: "type",
      label: "型態",
      options: searchOptions.type,
      value: value.type,
    },
  ];

  const apply = (next: NekomaidSearchFormValue) => {
    // 收起手機鍵盤，才看得到結果
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setFilterOpen(false);
    setSuggesting(false);
    update({ keyword: next.keyword });
    onSearch(normalizeSearch(next));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    apply(draft);
  };

  return (
    <Stack spacing={1.25}>
      <ClickAwayListener onClickAway={() => setSuggesting(false)}>
        <Box
          component="form"
          onKeyDown={(event) => event.key === "Escape" && setSuggesting(false)}
          onSubmit={submit}
          role="search"
          sx={{ position: "relative" }}
        >
          <Paper
            sx={{
              alignItems: "center",
              borderRadius: "24px",
              display: "flex",
              height: 48,
              px: 0.25,
              "&:focus-within": { borderColor: "primary.main" },
            }}
            variant="outlined"
          >
            <IconButton
              aria-label="搜尋"
              sx={{ height: 44, width: 44 }}
              type="submit"
            >
              <SearchIcon fontSize="small" />
            </IconButton>
            <InputBase
              inputProps={{
                "aria-label": "搜尋 tag、標題、畫師",
                autoComplete: "off",
                enterKeyHint: "search",
              }}
              onChange={(event) => {
                update({ keyword: event.target.value });
                setFilterOpen(false);
                setSuggesting(true);
              }}
              placeholder="搜尋 tag、標題、畫師"
              // 小於 16 px 時 iOS 會自動放大畫面
              sx={{ flex: 1, fontSize: 16, minWidth: 0 }}
              value={draft.keyword}
            />
            {draft.keyword && (
              <IconButton
                aria-label="清除輸入"
                onClick={() =>
                  // 已經用這個字搜尋時，清掉就重新搜尋
                  value.keyword
                    ? apply({ ...value, keyword: "" })
                    : update({ keyword: "" })
                }
                sx={{ height: 44, width: 44 }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            )}
            <Button
              aria-controls={panelId}
              aria-expanded={filterOpen}
              onClick={() => {
                setSuggesting(false);
                setFilterOpen((prev) => !prev);
              }}
              startIcon={<TuneIcon />}
              sx={{ color: "text.primary", flexShrink: 0, px: 1.5 }}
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
          </Paper>
          {suggesting && draft.keyword.trim() && (
            <Paper
              elevation={8}
              sx={{
                borderRadius: 2,
                left: 0,
                maxHeight: "70dvh",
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
                onAuthor={() => {
                  setSuggesting(false);
                  update({ keyword: "" });
                }}
                onKeyword={() => apply(draft)}
                onTag={(tag, state) => apply(pickTag(value, tag, state))}
                query={draft.keyword}
                rating={value.rating}
              />
            </Paper>
          )}
          <Collapse id={panelId} in={filterOpen} unmountOnExit>
            <Paper sx={{ borderRadius: 2, mt: 1.25, p: 2 }} variant="outlined">
              <Stack spacing={1.75}>
                <WallpaperFields draft={draft} onChange={update} />
                <Stack direction="row" spacing={1}>
                  <Button
                    onClick={() => update({ wallpaper: "", minWidth: "" })}
                    sx={{ flexShrink: 0 }}
                    type="button"
                    variant="outlined"
                  >
                    清除篩選
                  </Button>
                  <Button sx={{ flex: 1 }} type="submit" variant="contained">
                    套用
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          </Collapse>
        </Box>
      </ClickAwayListener>
      <FilterMenus
        menus={menus}
        onOpen={setMenu}
        onSelect={(field, next) => apply({ ...value, [field]: next })}
        open={menu}
        tagCount={value.tags.length + value.excludeTags.length}
      />
      <TagSheet
        onApply={(next) => {
          setMenu(null);
          apply({ ...value, ...next });
        }}
        onClose={() => setMenu(null)}
        open={menu === "tag"}
        rating={value.rating}
        relatedLabel={hasConditions(value) ? "相關 tag" : "熱門 tag"}
        relatedTags={relatedTags}
        value={value}
      />
    </Stack>
  );
}
