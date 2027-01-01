import { Button, Paper, Stack, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { SearchFilterFields } from "./SearchFilterFields.tsx";
import {
  type NekomaidSearchFormValue,
  normalizeSearch,
  useSearchDraft,
} from "./searchForm.ts";

export function SearchPanel({
  value,
  onSearch,
}: {
  value: NekomaidSearchFormValue;
  onSearch: (next: NekomaidSearchFormValue) => void;
}) {
  const { draft, update } = useSearchDraft(value);

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, p: 2.5 }}>
      <Stack spacing={2}>
        <Typography fontWeight={900} variant="h6">
          搜尋條件
        </Typography>
        <TextField
          label="Tag"
          value={draft.tags[0] ?? ""}
          onChange={(event) => update({ tags: [event.target.value] })}
        />
        <SearchFilterFields draft={draft} onChange={update} />
        <Button
          startIcon={<SearchIcon />}
          variant="contained"
          onClick={() => onSearch(normalizeSearch(draft))}
        >
          搜尋
        </Button>
      </Stack>
    </Paper>
  );
}
