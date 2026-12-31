import { useEffect, useEffectEvent, useState } from "react";

/** 按住快轉時每張停多久；第一張停久一點，只點一下才不會跳兩張 */
const SKIM_MS = 260;
const SKIM_FIRST_MS = 450;
/** 先載入後面幾張，快轉時才接得上 */
const PRELOAD = 3;

/** 像限時動態一樣自動換下一張；播完一輪回到封面就停，點一下會從那裡繼續 */
export function useStory(stills: string[], paused: boolean) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(stills.length > 0);
  // 圖片還沒出來之前先不計時；封面是發牌時就載入的
  const [loaded, setLoaded] = useState(0);
  const [skim, setSkim] = useState<"off" | "first" | "on">("off");
  const count = stills.length + 1;
  const ready = frame === 0 || loaded === frame;

  const following = stills.slice(frame, frame + PRELOAD).join("\n");
  useEffect(() => {
    for (const src of following.split("\n")) if (src) new Image().src = src;
  }, [following]);

  /** 換到第幾張；超過最後一張就回封面 */
  const goTo = (next: number) => {
    setFrame(next % count);
    setPlaying(count > 1);
  };

  // 按住時一直往下翻，等圖片出來才翻下一張；翻完一輪停在封面
  const skimNext = useEffectEvent(() => {
    goTo(frame + 1);
    const finished = frame + 1 === count;
    setSkim(finished ? "off" : "on");
    if (finished) setPlaying(false);
  });
  useEffect(() => {
    if (skim === "off" || !ready) return;
    const timer = setTimeout(
      skimNext,
      skim === "first" ? SKIM_FIRST_MS : SKIM_MS,
    );
    return () => clearTimeout(timer);
  }, [skim, ready, frame]);

  return {
    frame,
    playing,
    running: playing && !paused && skim === "off" && ready,
    next: () => goTo(frame + 1),
    previous: () => goTo(Math.max(0, frame - 1)),
    startSkim: () => {
      goTo(frame + 1);
      setSkim("first");
    },
    stopSkim: () => setSkim("off"),
    /** 目前這張的時間到了 */
    finish: () => {
      const last = frame === count - 1;
      setFrame(last ? 0 : frame + 1);
      setPlaying(!last);
    },
    onLoad: () => setLoaded(frame),
  };
}
