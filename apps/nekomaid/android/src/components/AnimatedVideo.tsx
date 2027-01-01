import { Box } from "@mui/material";

import type { NekomaidPhoto } from "@/types/nekomaid.ts";
import type { LoopVideo } from "@app/lib/loopVideo.ts";
import { useSettings } from "@app/lib/settings.ts";

/** 動圖本體：伺服器存成沒有聲音的 WebM，當成影片播放；循環與否看設定 */
export function AnimatedVideo({
  photo,
  title,
  poster,
  control,
  onLoad,
  onError,
}: {
  photo: NekomaidPhoto;
  title: string;
  poster?: string;
  control: LoopVideo;
  /** 第一個畫面可以顯示時 */
  onLoad?: () => void;
  onError: () => void;
}) {
  const { loopAnimation } = useSettings();
  return (
    <Box
      aria-label={title}
      autoPlay
      component="video"
      loop={loopAnimation}
      muted
      onError={onError}
      onLoadedData={onLoad}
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
