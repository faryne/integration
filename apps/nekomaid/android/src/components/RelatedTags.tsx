import { ButtonBase, Stack, Typography } from "@mui/material";

/** 列表上方的相關 tag：排成一列左右滑，跟著列表捲走 */
export function RelatedTags({
  tags,
  onSelect,
}: {
  tags: string[];
  onSelect: (tag: string) => void;
}) {
  if (!tags.length) return null;
  return (
    <Stack
      aria-label="相關 tag"
      className="hide-scrollbar"
      component="nav"
      direction="row"
      spacing={1}
      sx={{ alignItems: "center", overflowX: "auto", pb: 1.75, px: 1.5 }}
    >
      <Typography
        aria-hidden
        color="text.secondary"
        sx={{ flex: "none", fontSize: 13 }}
      >
        相關 tag
      </Typography>
      {tags.map((tag) => (
        <ButtonBase
          key={tag}
          onClick={() => onSelect(tag)}
          sx={{
            bgcolor: "primary.light",
            borderRadius: 5,
            color: "#8F2A4B",
            flex: "none",
            fontSize: 14,
            fontWeight: 500,
            height: 40,
            px: 1.75,
          }}
        >
          {tag}
        </ButtonBase>
      ))}
    </Stack>
  );
}
