import { type PointerEvent, useRef, useState } from "react";

import type { SwipeChoice } from "@app/lib/swipeDeck.ts";

/** 手指移動超過這個距離才算滑動，不到就當成點 */
const SLOP = 6;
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

/**
 * 卡片手勢：右滑想看、左滑換一道、上滑播放。
 * drag 掛在整塊區域上，從按鈕或片名開始滑也算；沒滑動的話，點擊照常由底下的按鈕處理
 */
export function useSwipe({
  onPlay,
  canChoose,
  onChoose,
}: {
  onPlay: () => void;
  /** 回 false 就讓卡片彈回原位（例如沒登入不能加入想看） */
  canChoose: (choice: SwipeChoice) => boolean;
  /** 卡片飛出去之後 */
  onChoose: (choice: SwipeChoice) => void;
}) {
  const start = useRef<(Offset & { id: number }) | null>(null);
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
      onPointerDown: (e: PointerEvent) => {
        // 第二根手指不算
        if (leaving || start.current) return;
        start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        setOffset({ x: 0, y: 0 });
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (start.current?.id !== e.pointerId) return;
        // 滑鼠在畫面外放開時收不到 pointerup
        if (e.pointerType === "mouse" && !e.buttons) return cancel();
        const to = moved(e);
        // 開始滑才接管：之後的 click 會落在這塊區域本身，不會誤按按鈕
        if (Math.hypot(to.x, to.y) > SLOP)
          e.currentTarget.setPointerCapture(e.pointerId);
        setOffset(to);
      },
      onPointerUp: (e: PointerEvent) => {
        if (start.current?.id !== e.pointerId) return;
        const to = moved(e);
        cancel();
        if (isUpward(to)) {
          if (to.y < -THRESHOLD) onPlay();
        } else if (to.x > THRESHOLD) choose("want");
        else if (to.x < -THRESHOLD) choose("skip");
      },
      onPointerCancel: (e: PointerEvent) => {
        if (start.current?.id === e.pointerId) cancel();
      },
    },
  };
}
