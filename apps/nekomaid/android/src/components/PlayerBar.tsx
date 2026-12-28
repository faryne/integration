import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { Box, IconButton } from "@mui/material";

import type { LoopVideo } from "@app/lib/loopVideo.ts";

/** 動圖的播放列：播放／暫停、進度、一輪的長度 */
export function PlayerBar({ control }: { control: LoopVideo }) {
  const { playing, duration, progressRef, toggle } = control;
  return (
    <Box
      sx={{
        alignItems: "center",
        bgcolor: "rgba(23, 17, 14, 0.78)",
        borderRadius: 7,
        color: "#fff",
        display: "flex",
        gap: 1.5,
        pr: 2.5,
      }}
    >
      <IconButton
        aria-label={playing ? "暫停" : "播放"}
        color="inherit"
        onClick={toggle}
      >
        {playing ? <PauseIcon /> : <PlayArrowIcon />}
      </IconButton>
      <Box
        sx={{
          bgcolor: "rgba(255, 255, 255, 0.3)",
          borderRadius: 1,
          flex: 1,
          height: 4,
          overflow: "hidden",
        }}
      >
        <Box
          ref={progressRef}
          sx={{
            bgcolor: "secondary.main",
            height: "100%",
            transform: "scaleX(0)",
            transformOrigin: "left",
          }}
        />
      </Box>
      {duration > 0 && (
        <Box sx={{ fontSize: 13 }}>循環 {Number(duration.toFixed(1))} 秒</Box>
      )}
    </Box>
  );
}
