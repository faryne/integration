import { Box } from "@mui/material";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import type { LoopVideo } from "@app/lib/loopVideo.ts";

/** 動圖本體：伺服器存成沒有聲音的 WebM，當成循環影片播放 */
export function AnimatedVideo({
  photo,
  title,
  poster,
  control,
  onError,
}: {
  photo: NekomaidPhoto;
  title: string;
  poster?: string;
  control: LoopVideo;
  onError: () => void;
}) {
  return (
    <Box
      aria-label={title}
      autoPlay
      component="video"
      loop
      muted
      onError={onError}
      playsInline
      poster={poster}
      ref={control.setVideo}
      src={photo.url}
      sx={{
        display: "block",
        height: "100%",
        objectFit: "contain",
        width: "100%",
      }}
    />
  );
}
