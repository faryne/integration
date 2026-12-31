import { type PointerEvent, useRef, useState } from "react";

import type { SwipeChoice } from "@app/lib/swipeDeck.ts";

/** 滑超過這個距離才算數 */
const THRESHOLD = 90;
/** 卡片飛出去的時間，要跟 SwipeCard.css 一致 */
const LEAVE_MS = 220;

export interface Offset {
  x: number;
  y: number;
}

/** 往上滑的角度比左右明顯，算「播放」 */
export const isUpward = ({ x, y }: Offset) => y < 0 && -y > Math.abs(x);

/** 卡片手勢：右滑想看、左滑換一道、上滑播放、點右邊看下一張劇照、點左邊看上一張 */
export function useSwipe({
  onTap,
  onPlay,
  canChoose,
  onChoose,
}: {
  /** left 是點在左邊三分之一 */
  onTap: (left: boolean) => void;
  onPlay: () => void;
  /** 回 false 就讓卡片彈回原位（例如沒登入不能加入想看） */
  canChoose: (choice: SwipeChoice) => boolean;
  /** 卡片飛出去之後 */
  onChoose: (choice: SwipeChoice) => void;
}) {
  const start = useRef<Offset | null>(null);
  const [offset, setOffset] = useState<Offset | null>(null);
  const [leaving, setLeaving] = useState<SwipeChoice | null>(null);

  const choose = (choice: SwipeChoice) => {
    if (leaving) return;
    setOffset(null);
    if (!canChoose(choice)) return;
    setLeaving(choice);
    setTimeout(() => onChoose(choice), LEAVE_MS);
  };
  const cancel = () => {
    start.current = null;
    setOffset(null);
  };
  const moved = (e: PointerEvent): Offset => ({
    x: e.clientX - start.current!.x,
    y: e.clientY - start.current!.y,
  });

  return {
    offset,
    leaving,
    choose,
    drag: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (leaving) return;
        start.current = { x: e.clientX, y: e.clientY };
        setOffset({ x: 0, y: 0 });
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent) => {
        if (start.current) setOffset(moved(e));
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        if (!start.current) return;
        const to = moved(e);
        cancel();
        if (Math.abs(to.x) < 6 && Math.abs(to.y) < 6) {
          const { left, width } = e.currentTarget.getBoundingClientRect();
          onTap(e.clientX - left < width / 3);
        } else if (isUpward(to)) {
          if (to.y < -THRESHOLD) onPlay();
        } else if (to.x > THRESHOLD) choose("want");
        else if (to.x < -THRESHOLD) choose("skip");
      },
      onPointerCancel: cancel,
    },
  };
}
