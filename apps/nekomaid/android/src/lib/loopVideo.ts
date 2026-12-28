import { useCallback, useEffect, useRef, useState } from "react";

/** 動圖播放控制：自動播放、暫停、進度；切到背景時暫停，回來時接著播 */
export function useLoopVideo() {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!video) return;
    const syncState = () => setPlaying(!video.paused);
    const syncDuration = () =>
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    let resumeOnVisible = false;
    const handleVisibility = () => {
      if (document.hidden) {
        resumeOnVisible = !video.paused;
        video.pause();
      } else if (resumeOnVisible) {
        void video.play().catch(() => undefined);
      }
    };
    video.addEventListener("play", syncState);
    video.addEventListener("pause", syncState);
    video.addEventListener("loadedmetadata", syncDuration);
    document.addEventListener("visibilitychange", handleVisibility);
    syncState();
    syncDuration();
    return () => {
      video.removeEventListener("play", syncState);
      video.removeEventListener("pause", syncState);
      video.removeEventListener("loadedmetadata", syncDuration);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [video]);

  // 動圖通常只有幾秒，timeupdate 一秒約 4 次會跳格，所以逐影格更新，直接寫 style
  useEffect(() => {
    if (!video || !playing) return;
    let frame = 0;
    const update = () => {
      const bar = progressRef.current;
      if (bar && video.duration)
        bar.style.transform = `scaleX(${video.currentTime / video.duration})`;
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [playing, video]);

  const toggle = useCallback(() => {
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }, [video]);

  return { setVideo, progressRef, playing, duration, toggle };
}

export type LoopVideo = ReturnType<typeof useLoopVideo>;
