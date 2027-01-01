import SearchIcon from "@mui/icons-material/Search";
import TuneIcon from "@mui/icons-material/Tune";
import { Box, ButtonBase } from "@mui/material";

/** 頁首的搜尋框：左邊點了開始打字，右邊是「篩選」與套用中的項數 */
export function SearchBar({
  keyword,
  filterCount,
  onSearch,
  onFilter,
}: {
  keyword: string;
  filterCount: number;
  onSearch: () => void;
  onFilter: () => void;
}) {
  return (
    <Box
      sx={{
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: 6,
        display: "flex",
        flex: 1,
        height: 48,
        minWidth: 0,
        overflow: "hidden",
      }}
    >
      <ButtonBase
        onClick={onSearch}
        sx={{
          color: keyword ? "text.primary" : "text.secondary",
          flex: 1,
          fontFamily: "inherit",
          fontSize: 15,
          gap: 1,
          justifyContent: "flex-start",
          minWidth: 0,
          pl: 1.75,
        }}
      >
        <SearchIcon fontSize="small" />
        <Box
          component="span"
          sx={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {keyword || "搜尋 tag、標題、畫師"}
        </Box>
      </ButtonBase>
      <ButtonBase
        onClick={onFilter}
        sx={{
          flex: "none",
          fontFamily: "inherit",
          fontSize: 14,
          fontWeight: 700,
          gap: 0.75,
          px: 1.75,
        }}
      >
        <TuneIcon fontSize="small" />
        篩選
        {filterCount > 0 && (
          <Box
            aria-label={`已套用 ${filterCount} 項`}
            component="span"
            role="img"
            sx={{
              bgcolor: "primary.main",
              borderRadius: "10px",
              color: "primary.contrastText",
              fontSize: 12,
              lineHeight: "20px",
              minWidth: 20,
            }}
          >
            {filterCount}
          </Box>
        )}
      </ButtonBase>
    </Box>
  );
}
