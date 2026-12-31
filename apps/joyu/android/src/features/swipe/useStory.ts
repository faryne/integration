import { useEffect, useState } from "react";

/** 像限時動態一樣自動換下一張；播完一輪回到封面就停，點一下會從那裡繼續 */
export function useStory(stills: string[], paused: boolean) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(stills.length > 0);
  // 圖片還沒出來之前先不計時；封面是發牌時就載入的
  const [loaded, setLoaded] = useState(0);
  const count = stills.length + 1;

  const following = stills[frame];
  useEffect(() => {
    if (following) new Image().src = following;
  }, [following]);

  return {
    frame,
    playing,
    running: playing && !paused && (frame === 0 || loaded === frame),
    next: () => {
      setFrame((frame + 1) % count);
      setPlaying(count > 1);
    },
    /** 目前這張的時間到了 */
    finish: () => {
      const last = frame === count - 1;
      setFrame(last ? 0 : frame + 1);
      setPlaying(!last);
    },
    onLoad: () => setLoaded(frame),
  };
}
