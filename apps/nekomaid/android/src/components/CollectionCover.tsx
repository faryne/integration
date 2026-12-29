import CollectionsOutlinedIcon from "@mui/icons-material/CollectionsOutlined";
import { Box } from "@mui/material";

/** 收藏集的封面，用最近放進去那件的縮圖；沒有作品時顯示圖示 */
export function CollectionCover({
  cover,
  width,
  height,
}: {
  cover: string | null;
  width: number;
  height: number;
}) {
  const size = { borderRadius: 3.5, flex: "none", height, width };
  if (cover)
    return (
      <Box
        alt=""
        component="img"
        loading="lazy"
        src={cover}
        sx={{
          ...size,
          bgcolor: "divider",
          display: "block",
          objectFit: "cover",
        }}
      />
    );
  return (
    <Box
      sx={{
        ...size,
        bgcolor: "divider",
        color: "text.secondary",
        display: "grid",
        placeItems: "center",
      }}
    >
      <CollectionsOutlinedIcon />
    </Box>
  );
}
