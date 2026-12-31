import { type PointerEvent, useRef, useState } from "react";

/** 圖示拉到這裡放手就重新整理，整理時也停在這裡 */
const TRIGGER = 64;
const MAX = 96;
/** 手指移動的距離打折，拉起來比較有阻力 */
const RESISTANCE = 0.5;

interface Start {
  id: number;
  x: number;
  y: number;
  locked: boolean;
}

/** 捲到最上面時往下拉的手勢；onRefresh 完成前不能再拉一次 */
export function usePull(onRefresh: () => Promise<unknown>) {
  const start = useRef<Start | null>(null);
  const [distance, setDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const end = () => {
    start.current = null;
    setDistance(0);
  };
  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return {
    /** 圖示離上緣多遠 */
    distance: refreshing ? TRIGGER : distance,
    pulling: distance > 0,
    armed: distance >= TRIGGER,
    refreshing,
    pull: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (refreshing || start.current || e.currentTarget.scrollTop > 0)
          return;
        // 蓋在頁面上的視窗（整理片單、確認）也會把事件傳上來
        if ((e.target as Element).closest('[role="dialog"]')) return;
        start.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          locked: false,
        };
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const from = start.current;
        if (from?.id !== e.pointerId) return;
        // 滑鼠在畫面外放開時收不到 pointerup
        if (e.pointerType === "mouse" && !e.buttons) return end();
        const dx = e.clientX - from.x;
        const dy = e.clientY - from.y;
        if (!from.locked) {
          if (Math.hypot(dx, dy) < 8) return;
          // 橫的滑讓給片架，往上滑是捲內容
          if (dy <= Math.abs(dx)) return end();
          from.locked = true;
          // 之後的 click 會落在捲動區本身，不會誤開影片
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        setDistance(Math.min(MAX, Math.max(0, dy * RESISTANCE)));
      },
      onPointerUp: (e: PointerEvent) => {
        if (start.current?.id !== e.pointerId) return;
        end();
        if (distance >= TRIGGER) void refresh();
      },
      onPointerCancel: (e: PointerEvent) => {
        if (start.current?.id === e.pointerId) end();
      },
    },
  };
}
