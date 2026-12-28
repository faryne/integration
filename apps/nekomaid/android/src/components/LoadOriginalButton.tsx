import { Box, Button } from "@mui/material";

/** 行動網路省流量時先顯示縮圖，點了才載原圖或播放動圖 */
export function LoadOriginalButton({
  thumb,
  label,
  onClick,
}: {
  thumb?: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <Box sx={{ height: "100%", position: "relative" }}>
      {thumb && (
        <Box
          alt=""
          component="img"
          src={thumb}
          sx={{ height: "100%", objectFit: "contain", width: "100%" }}
        />
      )}
      <Box
        sx={{
          display: "grid",
          inset: 0,
          placeItems: "center",
          position: "absolute",
        }}
      >
        <Button onClick={onClick} variant="contained">
          {label}
        </Button>
      </Box>
    </Box>
  );
}
