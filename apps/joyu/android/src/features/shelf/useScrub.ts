import { type PointerEvent, useRef } from "react";

/** 手指每移動這麼多，就換下一片 */
const STEP = 22;

interface Start {
  x: number;
  y: number;
  focus: number;
  locked: boolean;
}

/** 在片架上左右滑：一片一片換；直的滑讓給頁面捲動或抽屜 */
export function useScrub(focus: number, setFocus: (index: number) => void) {
  const start = useRef<Start | null>(null);
  const end = () => {
    start.current = null;
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      start.current = { x: e.clientX, y: e.clientY, focus, locked: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const from = start.current;
      if (!from) return;
      // 滑鼠在畫面外放開時收不到 pointerup
      if (e.pointerType === "mouse" && !e.buttons) return end();
      const dx = e.clientX - from.x;
      if (!from.locked) {
        if (Math.abs(dx) < 7) return;
        if (Math.abs(e.clientY - from.y) > Math.abs(dx)) return end();
        from.locked = true;
        // 之後的 click 會落在片架本身，不會誤開影片
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      setFocus(from.focus - Math.round(dx / STEP));
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}
