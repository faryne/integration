import { type RefObject, useEffect, useState } from "react";

/** 拉超過這個距離（px）放開才會更新 */
export const pullThreshold = 64;
const maxPull = 104;

/** 手指移動距離換算成列表下移的距離：越拉越重 */
export const pullDistance = (moved: number) =>
  Math.min(maxPull, Math.max(0, moved * 0.5));

/**
 * 在頁面最上方往下拉，回傳目前拉開的距離；放開時超過門檻就呼叫 onRelease。
 * 掛原生的 touch 事件：React 的 onTouchMove 是 passive，不能 preventDefault。
 */
export function usePullGesture(
  targetRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onRelease: () => void,
) {
  const [distance, setDistance] = useState(0);

  useEffect(() => {
    const target = targetRef.current;
    if (!target || !enabled) return;

    let start: { x: number; y: number } | null = null;
    let pulling = false;
    let current = 0;

    const update = (next: number) => {
      current = next;
      setDistance(next);
    };
    const reset = () => {
      start = null;
      pulling = false;
      update(0);
    };
    const handleStart = ({ touches }: TouchEvent) => {
      if (touches.length > 1) reset();
      else if (window.scrollY <= 0)
        start = { x: touches[0].clientX, y: touches[0].clientY };
    };
    const handleMove = (event: TouchEvent) => {
      if (!start) return;
      const x = event.touches[0].clientX - start.x;
      const y = event.touches[0].clientY - start.y;
      if (!pulling) {
        // 第一次移動就決定方向：往上捲或左右滑篩選列時交還給瀏覽器
        if (y <= Math.abs(x) || !event.cancelable) {
          start = null;
          return;
        }
        pulling = true;
      }
      if (event.cancelable) event.preventDefault();
      update(pullDistance(y));
    };
    const handleEnd = () => {
      const release = pulling && current >= pullThreshold;
      if (start) reset();
      if (release) onRelease();
    };

    const options = { passive: false };
    target.addEventListener("touchstart", handleStart, { passive: true });
    target.addEventListener("touchmove", handleMove, options);
    target.addEventListener("touchend", handleEnd);
    target.addEventListener("touchcancel", reset);
    return () => {
      setDistance(0);
      target.removeEventListener("touchstart", handleStart);
      target.removeEventListener("touchmove", handleMove);
      target.removeEventListener("touchend", handleEnd);
      target.removeEventListener("touchcancel", reset);
    };
  }, [enabled, onRelease, targetRef]);

  return distance;
}
