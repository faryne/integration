import BlockIcon from "@mui/icons-material/Block";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import SearchIcon from "@mui/icons-material/Search";
import { Box, ButtonBase, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";

import {
  useNekomaidAuthorSuggest,
  useNekomaidTagSuggest,
} from "@/apis/nekomaid/search.ts";
import { SiteIcon } from "@/components/nekomaid/ArtworkByline.tsx";
import { nekomaidTargetPath } from "@/helpers/nekomaid.ts";
import { useDebouncedValue } from "@/helpers/useDebouncedValue.ts";

/** 標出符合的字（不分大小寫） */
function Highlight({ text, query }: { text: string; query: string }) {
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  if (start < 0) return text;
  const end = start + query.length;
  return (
    <>
      {text.slice(0, start)}
      <Box component="b" sx={{ color: "primary.main", fontWeight: 700 }}>
        {text.slice(start, end)}
      </Box>
      {text.slice(end)}
    </>
  );
}

const rowSx = {
  color: "text.primary",
  fontFamily: "inherit",
  fontSize: 15,
  gap: 1.25,
  justifyContent: "flex-start",
  minHeight: 48,
  px: 2,
  textAlign: "left",
  width: "100%",
  "&:hover, &.Mui-focusVisible": { bgcolor: "primary.light" },
} as const;

function GroupLabel({ children }: { children: string }) {
  return (
    <Typography
      color="text.secondary"
      fontSize={13}
      fontWeight={700}
      sx={{ pb: 0.5, pt: 1.5, px: 2 }}
    >
      {children}
    </Typography>
  );
}

/** 打字時的建議：直接搜這個字、加上或排除 tag、到畫師頁。電腦版網頁與 App 共用 */
export function SearchSuggestions({
  query,
  rating,
  hint,
  onKeyword,
  onTag,
  onAuthor,
}: {
  query: string;
  /** 只建議這個分級的作品用到的 tag */
  rating: string;
  /** 第一列右邊的提示，例如電腦版的 Enter */
  hint?: ReactNode;
  onKeyword: () => void;
  onTag: (tag: string, state: "include" | "exclude") => void;
  /** 點了畫師（已經由連結換頁） */
  onAuthor: () => void;
}) {
  const typed = query.trim();
  const debounced = useDebouncedValue(typed, 300);
  const tags = useNekomaidTagSuggest(typed && debounced, rating).data ?? [];
  const authors = useNekomaidAuthorSuggest(typed && debounced).data ?? [];
  if (!typed) return null;

  return (
    <Box>
      <ButtonBase
        onClick={onKeyword}
        sx={{ ...rowSx, bgcolor: "primary.light", fontWeight: 500 }}
        type="button"
      >
        <SearchIcon fontSize="small" />
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          在標題、tag、畫師裡找「{typed}」
        </Box>
        {hint}
      </ButtonBase>
      {tags.length > 0 && <GroupLabel>tag</GroupLabel>}
      {tags.map(({ value, count }) => (
        <Box key={value} sx={{ alignItems: "center", display: "flex" }}>
          <ButtonBase
            onClick={() => onTag(value, "include")}
            sx={{ ...rowSx, flex: 1, minWidth: 0 }}
            type="button"
          >
            <Box
              aria-hidden
              component="span"
              sx={{
                color: "primary.main",
                fontWeight: 700,
                textAlign: "center",
                width: 20,
              }}
            >
              #
            </Box>
            <Box
              component="span"
              sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}
            >
              <Highlight query={debounced} text={value} />
            </Box>
            <Box
              component="span"
              sx={{ color: "text.secondary", flex: "none", fontSize: 13 }}
            >
              {count.toLocaleString()} 件
            </Box>
          </ButtonBase>
          <ButtonBase
            aria-label={`不包含 ${value}`}
            onClick={() => onTag(value, "exclude")}
            sx={{
              borderRadius: "22px",
              color: "text.secondary",
              flex: "none",
              fontFamily: "inherit",
              fontSize: 13,
              fontWeight: 500,
              gap: 0.5,
              height: 44,
              mr: 1,
              px: 1.25,
              "&:hover, &.Mui-focusVisible": { bgcolor: "primary.light" },
            }}
            type="button"
          >
            <BlockIcon sx={{ fontSize: 16 }} />
            不包含
          </ButtonBase>
        </Box>
      ))}
      {authors.length > 0 && <GroupLabel>畫師</GroupLabel>}
      {authors.map(({ site, author_id, nickname }) => (
        <ButtonBase
          component={RouterLink}
          key={`${site}/${author_id}`}
          onClick={onAuthor}
          sx={rowSx}
          to={nekomaidTargetPath(site, author_id)}
        >
          <PersonOutlineIcon fontSize="small" />
          <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
            <Highlight query={debounced} text={nickname} />
          </Box>
          <SiteIcon site={site} />
          <ChevronRightIcon
            sx={{ color: "text.secondary", fontSize: 20, ml: "auto" }}
          />
        </ButtonBase>
      ))}
    </Box>
  );
}
