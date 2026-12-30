import { type PointerEvent, useRef, useState } from "react";

import {
  type Face,
  faceAt,
  faces,
  glossOffset,
  nearestAngle,
  snapAngle,
} from "./boxAngle.ts";

/** 左右拖曳轉動外盒，放開後停在最近的一面；拖曳中只改 CSS 變數 */
export function useBoxTurn(enabled: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; locked: boolean } | null>(null);
  const [angle, setAngle] = useState<number>(faces[0].angle);

  const show = (next: number, dragging: boolean) => {
    const el = box.current;
    if (!el) return;
    for (const [name, value] of Object.entries(boxStyle(next)))
      el.style.setProperty(name, value);
    el.classList.toggle("turning", dragging);
  };
  const settle = (next: number) => {
    show(next, false);
    setAngle(next);
  };
  const dragged = (e: PointerEvent) =>
    angle + (e.clientX - start.current!.x) * 0.75;
  const release = (e: PointerEvent) => {
    if (start.current?.locked) settle(snapAngle(dragged(e)));
    start.current = null;
  };

  return {
    box,
    style: boxStyle(angle),
    face: faceAt(angle),
    turnTo: (face: Face) => settle(nearestAngle(angle, [face.angle])),
    drag: {
      onPointerDown: (e: PointerEvent) => {
        if (enabled)
          start.current = { x: e.clientX, y: e.clientY, locked: false };
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const from = start.current;
        if (!from) return;
        if (e.pointerType === "mouse" && !e.buttons) return release(e);
        const dx = Math.abs(e.clientX - from.x);
        const dy = Math.abs(e.clientY - from.y);
        if (!from.locked) {
          if (dx < 8 && dy < 8) return;
          // 直的拖曳交給抽屜
          if (dy >= dx) {
            start.current = null;
            return;
          }
          from.locked = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        show(dragged(e), true);
      },
      onPointerUp: release,
      onPointerCancel: release,
    },
  };
}

/** --rest 是同一圈的正面 0 度：掀開盒蓋時外盒要轉回正面 */
const boxStyle = (angle: number): Record<string, string> => ({
  "--angle": `${angle}deg`,
  "--rest": `${Math.round(angle / 360) * 360}deg`,
  "--gloss": `${glossOffset(angle)}px`,
});
