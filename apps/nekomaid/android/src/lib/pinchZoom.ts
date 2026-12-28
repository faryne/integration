import { type RefObject, useEffect } from "react";

const maxScale = 5;
const doubleTapScale = 2.5;
const doubleTapMs = 280;
const tapMoveLimit = 10;

interface Point {
  x: number;
  y: number;
}

const middle = (touches: TouchList): Point => ({
  x: (touches[0].clientX + touches[1].clientX) / 2,
  y: (touches[0].clientY + touches[1].clientY) / 2,
});
const distance = (touches: TouchList) =>
  Math.hypot(
    touches[0].clientX - touches[1].clientX,
    touches[0].clientY - touches[1].clientY,
  );
const clamp = (value: number, limit: number) =>
  Math.min(limit, Math.max(-limit, value));

/**
 * 雙指縮放、放大後單指拖曳、點兩下放大／還原，單點呼叫 onTap。
 * 用 touch 事件而不是 pointer 事件：沒放大時單指要留給瀏覽器捲動換頁，
 * 只有雙指或已放大時才 preventDefault，pointer 事件做不到這種中途切換。
 * 位移直接寫進 style、不經過 React，拖曳時才不會卡。
 */
export function usePinchZoom(
  frameRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  onTap: () => void,
) {
  useEffect(() => {
    const frame = frameRef.current;
    const content = contentRef.current;
    if (!frame || !content) return;

    let scale = 1;
    let offset: Point = { x: 0, y: 0 };
    let gesture: {
      scale: number;
      offset: Point;
      center: Point;
      distance: number;
    } | null = null;
    let tapStart: Point | null = null;
    let tapTimer = 0;

    const apply = (animate = false) => {
      const limitX = (frame.clientWidth * (scale - 1)) / 2;
      const limitY = (frame.clientHeight * (scale - 1)) / 2;
      offset = { x: clamp(offset.x, limitX), y: clamp(offset.y, limitY) };
      content.style.transition = animate ? "transform 200ms ease" : "none";
      content.style.transform =
        scale === 1
          ? ""
          : `translate(${offset.x}px, ${offset.y}px) scale(${scale})`;
    };

    /** 以畫面上的 point 為中心縮放，手指下的內容不會跑掉 */
    const zoomAt = (from: Point, to: Point, base: Point, ratio: number) => {
      const rect = frame.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      offset = {
        x: to.x - cx - (from.x - cx - base.x) * ratio,
        y: to.y - cy - (from.y - cy - base.y) * ratio,
      };
    };

    const startGesture = (touches: TouchList) => {
      const double = touches.length > 1;
      gesture = {
        scale,
        offset,
        center: double
          ? middle(touches)
          : { x: touches[0].clientX, y: touches[0].clientY },
        distance: double ? distance(touches) : 0,
      };
    };

    const handleStart = (event: TouchEvent) => {
      const { touches } = event;
      if (touches.length > 1) {
        if (event.cancelable) event.preventDefault();
        tapStart = null;
      } else {
        tapStart = { x: touches[0].clientX, y: touches[0].clientY };
      }
      startGesture(touches);
    };

    const handleMove = (event: TouchEvent) => {
      const { touches } = event;
      if (
        tapStart &&
        Math.hypot(
          touches[0].clientX - tapStart.x,
          touches[0].clientY - tapStart.y,
        ) > tapMoveLimit
      )
        tapStart = null;
      if (!gesture || (touches.length < 2 && scale === 1)) return;
      if (event.cancelable) event.preventDefault();
      if (touches.length > 1) {
        const ratio = distance(touches) / (gesture.distance || 1);
        scale = Math.min(maxScale, Math.max(1, gesture.scale * ratio));
        zoomAt(
          gesture.center,
          middle(touches),
          gesture.offset,
          scale / gesture.scale,
        );
      } else {
        offset = {
          x: gesture.offset.x + touches[0].clientX - gesture.center.x,
          y: gesture.offset.y + touches[0].clientY - gesture.center.y,
        };
      }
      apply();
    };

    const handleTap = (point: Point) => {
      if (!tapTimer) {
        tapTimer = window.setTimeout(() => {
          tapTimer = 0;
          onTap();
        }, doubleTapMs);
        return;
      }
      window.clearTimeout(tapTimer);
      tapTimer = 0;
      const next = scale > 1 ? 1 : doubleTapScale;
      zoomAt(point, point, offset, next / scale);
      scale = next;
      apply(true);
    };

    const handleEnd = (event: TouchEvent) => {
      if (event.touches.length > 0) {
        // 放開一指後，用剩下的手指接著拖曳
        startGesture(event.touches);
        return;
      }
      gesture = null;
      if (scale < 1.05 && scale !== 1) {
        scale = 1;
        apply(true);
      }
      if (tapStart) {
        // 擋掉瀏覽器補送的 click，避免同一下觸發兩次
        if (event.cancelable) event.preventDefault();
        handleTap(tapStart);
        tapStart = null;
      }
    };
    const handleCancel = () => {
      gesture = null;
      tapStart = null;
    };

    // React 的 onTouchMove 是 passive，不能 preventDefault，所以自己掛
    const options = { passive: false };
    frame.addEventListener("touchstart", handleStart, options);
    frame.addEventListener("touchmove", handleMove, options);
    frame.addEventListener("touchend", handleEnd, options);
    frame.addEventListener("touchcancel", handleCancel);
    return () => {
      window.clearTimeout(tapTimer);
      frame.removeEventListener("touchstart", handleStart);
      frame.removeEventListener("touchmove", handleMove);
      frame.removeEventListener("touchend", handleEnd);
      frame.removeEventListener("touchcancel", handleCancel);
    };
  }, [contentRef, frameRef, onTap]);
}
