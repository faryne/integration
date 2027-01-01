import { type RefObject, useEffect, useEffectEvent, useState } from "react";

/** 播放前的動畫：先打開外盒，再轉光碟 */
export type PlayStep = "idle" | "opening" | "spinning";

/** 盒蓋掀開（520ms，見 DiscBox.css 的 box-unboxing）後停一下，看得到光碟 */
const OPEN_MS = 640;
const SPIN_MS = 650;

/** 盒子還關著就從打開開始演，已經打開的直接轉光碟；演完才播放，中途關掉抽屜或打開別的就不播 */
export function usePlayDisc({
  active,
  box,
  full,
  setFull,
  onPlay,
}: {
  /** 抽屜正在看的是不是這一部；蓋在底下時元件還留著，不會自己停 */
  active: boolean;
  box: RefObject<HTMLElement | null>;
  full: boolean;
  setFull: (full: boolean) => void;
  onPlay: () => void;
}) {
  const [step, setStep] = useState<PlayStep>("idle");

  // 等 box-unboxing 的速度套用之後才打開，所以放在 effect 裡
  const open = useEffectEvent(() => setFull(true));
  const finish = useEffectEvent(() => {
    setStep("idle");
    onPlay();
  });
  useEffect(() => {
    if (step === "idle") return;
    if (!active) {
      setStep("idle");
      return;
    }
    if (step === "opening") open();
    const timer = setTimeout(
      () => (step === "opening" ? setStep("spinning") : finish()),
      step === "opening" ? OPEN_MS : SPIN_MS,
    );
    return () => clearTimeout(timer);
  }, [active, step]);

  return {
    step,
    play: () => {
      if (step !== "idle") return;
      // 往下捲過的話先捲回來，才看得到光碟
      box.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      setStep(full ? "spinning" : "opening");
    },
  };
}
